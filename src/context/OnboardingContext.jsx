import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth-context';
import { OnboardingContext } from './onboarding-context';
import ChecklistOnboarding from './ChecklistOnboarding';
import {
    DASHBOARD_PAUSE_MS,
    MAIN_TOUR_STEPS,
    PAGE_TOURS,
    PAGE_TOUR_LIST,
    TARGET_WAIT_TIMEOUT_MS,
    WELCOME_DURATION_MS,
    isOnboardingTestEnabled,
} from '../config/onboardingTours';

/**
 * Centralized backend integration point for onboarding eligibility & persistence.
 * Backend support is currently ON HOLD: automatic onboarding is disabled for normal logins
 * until the backend provides persisted `is_new_user` and `onboarding_status` fields.
 */
// eslint-disable-next-line no-unused-vars
const getBackendOnboardingEligibility = (user) => {
    // Future backend integration:
    // return Boolean(user?.is_new_user && user?.onboarding_status === 'pending');
    return false;
};

const persistBackendOnboardingStatus = async (status, { testMode = false } = {}) => {
    if (testMode) return;
    // Future backend integration (ON HOLD):
    // await authService.updateOnboardingStatus({ status });
    void status;
};

const isElementVisibleAndEnabled = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
};

const findTargetElements = (step) => {
    if (!step) return [];
    if (step.readyTarget) {
        const ready = document.querySelector(step.readyTarget);
        if (!isElementVisibleAndEnabled(ready)) return [];
    }
    if (Array.isArray(step.targets) && step.targets.length > 0) {
        const candidates = step.targets.map((selector) => document.querySelector(selector));
        return candidates.every(isElementVisibleAndEnabled) ? candidates : [];
    }
    if (!step.target) return [];
    const selectors = String(step.target).split(',').map((s) => s.trim()).filter(Boolean);
    for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (isElementVisibleAndEnabled(el)) return [el];
    }
    return [];
};

const closeOnboardingOverlays = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('cliks:onboarding-profile-close'));
    window.dispatchEvent(new CustomEvent('cliks:onboarding-bit-close'));
};

export const OnboardingProvider = ({ children, checklist = false }) => {
    const { user, isAuthenticated, isLoading } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [showWelcome, setShowWelcome] = useState(false);
    const [isDashboardPause, setIsDashboardPause] = useState(false);
    const [activeTour, setActiveTour] = useState(null); // { id, title, isMain, automated, testMode, steps }
    const [stepIndex, setStepIndex] = useState(0);
    const [targetElement, setTargetElement] = useState(null);
    const [targetElements, setTargetElements] = useState([]);
    const [completionNotice, setCompletionNotice] = useState('');

    const activeTourRef = useRef(null);
    useEffect(() => { activeTourRef.current = activeTour; }, [activeTour]);
    const testModeRef = useRef(false);
    const welcomeTimerRef = useRef(null);
    const pauseTimerRef = useRef(null);
    const stepTimerRef = useRef(null);
    const missingTargetTimerRef = useRef(null);
    const completionTimerRef = useRef(null);

    const clearAllTimers = useCallback(() => {
        if (welcomeTimerRef.current) {
            clearTimeout(welcomeTimerRef.current);
            welcomeTimerRef.current = null;
        }
        if (pauseTimerRef.current) {
            clearTimeout(pauseTimerRef.current);
            pauseTimerRef.current = null;
        }
        if (stepTimerRef.current) {
            clearTimeout(stepTimerRef.current);
            stepTimerRef.current = null;
        }
        if (missingTargetTimerRef.current) {
            clearTimeout(missingTargetTimerRef.current);
            missingTargetTimerRef.current = null;
        }
    }, []);

    const activeSteps = useMemo(() => activeTour?.steps || [], [activeTour]);
    const currentStep = activeSteps[stepIndex] || null;

    const guidanceProgress = useMemo(() => {
        const guidanceSteps = activeSteps.filter((step) => !step.clickOnly);
        const total = guidanceSteps.length || activeSteps.length;
        if (!currentStep) return { current: 0, total };
        if (currentStep.clickOnly) {
            const completedCount = activeSteps.slice(0, stepIndex).filter((s) => !s.clickOnly).length;
            return { current: Math.min(total, completedCount + 1), total };
        }
        const idx = guidanceSteps.findIndex((s) => s.id === currentStep.id);
        return { current: idx >= 0 ? idx + 1 : stepIndex + 1, total };
    }, [activeSteps, currentStep, stepIndex]);

    const cleanupWalkthrough = useCallback(() => {
        clearAllTimers();
        closeOnboardingOverlays();
        setShowWelcome(false);
        setIsDashboardPause(false);
        setActiveTour(null);
        setStepIndex(0);
        setTargetElement(null);
        setTargetElements([]);
    }, [clearAllTimers]);

    // Reset walkthrough state on logout or user switch; auto-start only when backend eligibility is true.
    useEffect(() => {
        cleanupWalkthrough();
        if (!isAuthenticated || isLoading || !user) return;
        if (getBackendOnboardingEligibility(user)) {
            testModeRef.current = false;
            setCompletionNotice('');
            setShowWelcome(true);
        }
    }, [isAuthenticated, isLoading, user, cleanupWalkthrough]);

    useEffect(() => {
        return () => {
            clearAllTimers();
            if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
        };
    }, [clearAllTimers]);

    const launchMainSteps = useCallback(({ testMode = false } = {}) => {
        clearAllTimers();
        setShowWelcome(false);
        setIsDashboardPause(false);
        setTargetElement(null);
        setTargetElements([]);
        setStepIndex(0);
        setActiveTour({
            id: 'main_tour',
            title: 'CLIKS Product Walkthrough',
            isMain: true,
            automated: true,
            testMode,
            steps: MAIN_TOUR_STEPS,
        });
    }, [clearAllTimers]);

    // Auto-continue from Welcome modal -> 1s normal Dashboard display -> Stage 1.4 Profile icon
    useEffect(() => {
        if (!showWelcome || activeTour) return undefined;
        welcomeTimerRef.current = setTimeout(() => {
            welcomeTimerRef.current = null;
            setShowWelcome(false);
            if (location.pathname !== '/books/dashboard') {
                navigate('/books/dashboard');
            }
            setIsDashboardPause(true);
            pauseTimerRef.current = setTimeout(() => {
                pauseTimerRef.current = null;
                launchMainSteps({ testMode: testModeRef.current });
            }, DASHBOARD_PAUSE_MS);
        }, WELCOME_DURATION_MS);

        return () => {
            if (welcomeTimerRef.current) {
                clearTimeout(welcomeTimerRef.current);
                welcomeTimerRef.current = null;
            }
        };
    }, [showWelcome, activeTour, location.pathname, navigate, launchMainSteps]);

    const startMainTour = useCallback(
        ({ skipWelcome = false, testMode = false } = {}) => {
            clearAllTimers();
            testModeRef.current = testMode;
            setCompletionNotice('');
            if (location.pathname !== '/books/dashboard') {
                navigate('/books/dashboard');
            }
            if (skipWelcome) {
                launchMainSteps({ testMode });
                return true;
            }
            setActiveTour(null);
            setIsDashboardPause(false);
            setStepIndex(0);
            setTargetElement(null);
            setTargetElements([]);
            setShowWelcome(true);
            return true;
        },
        [clearAllTimers, launchMainSteps, location.pathname, navigate]
    );

    // TEMPORARY_ONBOARDING_TEST: Manual repeated trigger for dev/test environments only.
    // Remove after manual walkthrough verification is approved.
    const startTestOnboardingTour = useCallback(() => {
        if (!isOnboardingTestEnabled()) return false;
        return startMainTour({ skipWelcome: false, testMode: true });
    }, [startMainTour]);

    const skipMainTour = useCallback(() => {
        const testMode = Boolean(activeTourRef.current?.testMode || testModeRef.current);
        cleanupWalkthrough();
        persistBackendOnboardingStatus('skipped', { testMode });
    }, [cleanupWalkthrough]);

    const skipActiveTour = useCallback(() => {
        const testMode = Boolean(activeTourRef.current?.testMode || testModeRef.current);
        cleanupWalkthrough();
        persistBackendOnboardingStatus('skipped', { testMode });
    }, [cleanupWalkthrough]);

    const finishActiveTour = useCallback(() => {
        const tour = activeTourRef.current;
        const testMode = Boolean(tour?.testMode || testModeRef.current);
        cleanupWalkthrough();
        if (location.pathname !== '/books/dashboard') {
            navigate('/books/dashboard');
        }
        persistBackendOnboardingStatus('completed', { testMode });
        setCompletionNotice('Walkthrough complete. Welcome to your CLIKS Dashboard.');
        if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
        completionTimerRef.current = setTimeout(() => {
            setCompletionNotice('');
        }, 5000);
    }, [cleanupWalkthrough, location.pathname, navigate]);

    const nextStep = useCallback(() => {
        clearAllTimers();
        setTargetElement(null);
        setTargetElements([]);
        if (stepIndex + 1 >= activeSteps.length) {
            finishActiveTour();
            return;
        }
        setStepIndex(stepIndex + 1);
    }, [activeSteps.length, clearAllTimers, finishActiveTour, stepIndex]);

    const prevStep = useCallback(() => {
        clearAllTimers();
        setTargetElement(null);
        setTargetElements([]);
        setStepIndex((prev) => Math.max(0, prev - 1));
    }, [clearAllTimers]);

    const startPageTour = useCallback(
        (tourId) => {
            const tour = PAGE_TOURS[tourId];
            if (!tour) return false;
            clearAllTimers();
            setShowWelcome(false);
            setIsDashboardPause(false);
            setTargetElement(null);
            setTargetElements([]);
            setActiveTour({
                id: tour.id,
                title: tour.title,
                isMain: false,
                automated: false,
                steps: tour.steps,
            });
            setStepIndex(0);
            if (tour.route && location.pathname !== tour.route) {
                navigate(tour.route);
            }
            return true;
        },
        [clearAllTimers, location.pathname, navigate]
    );

    const handleInteractiveTargetClick = useCallback(() => {
        if (!activeTourRef.current?.automated) {
            nextStep();
        }
    }, [nextStep]);

    // Automated step execution: route navigation, dropdowns/sidebars, target readiness, click transition & auto-advance.
    useEffect(() => {
        if (!activeTour || !currentStep) {
            setTargetElement(null);
            setTargetElements([]);
            return undefined;
        }

        let cancelled = false;
        const isAutomated = Boolean(activeTour.automated);

        if (currentStep.openProfile) {
            window.dispatchEvent(new CustomEvent('cliks:onboarding-profile-open'));
        } else if (!currentStep.openProfileAfterClick) {
            window.dispatchEvent(new CustomEvent('cliks:onboarding-profile-close'));
        }

        if (currentStep.closeBitDrawer) {
            window.dispatchEvent(new CustomEvent('cliks:onboarding-bit-close'));
        }

        if (currentStep.requiresSidebar) {
            window.dispatchEvent(new CustomEvent('cliks:ensure-sidebar-open'));
        }

        if (currentStep.route && location.pathname !== currentStep.route) {
            setTargetElement(null);
            setTargetElements([]);
            navigate(currentStep.route);
        }

        const advanceOrFinish = () => {
            if (cancelled) return;
            if (currentStep.openProfileAfterClick) {
                window.dispatchEvent(new CustomEvent('cliks:onboarding-profile-open'));
            }
            if (currentStep.navTo && location.pathname !== currentStep.navTo) {
                navigate(currentStep.navTo);
            }
            if (stepIndex + 1 >= activeSteps.length) {
                finishActiveTour();
            } else {
                setTargetElement(null);
                setTargetElements([]);
                setStepIndex(stepIndex + 1);
            }
        };

        const tryResolve = () => {
            if (cancelled) return false;
            if (currentStep.route && location.pathname !== currentStep.route) {
                return false;
            }
            const found = findTargetElements(currentStep);
            if (found.length === 0) return false;

            if (missingTargetTimerRef.current) {
                clearTimeout(missingTargetTimerRef.current);
                missingTargetTimerRef.current = null;
            }
            setTargetElement(found[0]);
            setTargetElements(found);

            if (isAutomated && !stepTimerRef.current) {
                stepTimerRef.current = setTimeout(() => {
                    stepTimerRef.current = null;
                    advanceOrFinish();
                }, currentStep.durationMs || 4000);
            }
            return true;
        };

        if (!tryResolve()) {
            if (isAutomated && !missingTargetTimerRef.current) {
                missingTargetTimerRef.current = setTimeout(() => {
                    missingTargetTimerRef.current = null;
                    advanceOrFinish();
                }, TARGET_WAIT_TIMEOUT_MS);
            }
        }

        const rafId = window.requestAnimationFrame(() => {
            tryResolve();
        });

        const observer = new MutationObserver(() => {
            if (tryResolve()) {
                observer.disconnect();
            }
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class', 'hidden', 'disabled', 'aria-disabled', 'data-tour'],
        });

        return () => {
            cancelled = true;
            window.cancelAnimationFrame(rafId);
            observer.disconnect();
            if (stepTimerRef.current) {
                clearTimeout(stepTimerRef.current);
                stepTimerRef.current = null;
            }
            if (missingTargetTimerRef.current) {
                clearTimeout(missingTargetTimerRef.current);
                missingTargetTimerRef.current = null;
            }
        };
    }, [activeTour, currentStep, stepIndex, activeSteps.length, location.pathname, navigate, finishActiveTour]);

    const value = useMemo(
        () => ({
            showWelcome,
            isDashboardPause,
            userName: user?.name || user?.username || '',
            activeTour,
            activeSteps,
            stepIndex,
            guidanceStepIndex: guidanceProgress.current,
            totalGuidanceSteps: guidanceProgress.total,
            currentStep,
            targetElement,
            targetElements,
            completionNotice,
            dismissCompletionNotice: () => setCompletionNotice(''),
            availablePageTours: PAGE_TOUR_LIST,
            startMainTour,
            startTestOnboardingTour,
            skipMainTour,
            startPageTour,
            handleInteractiveTargetClick,
            nextStep,
            prevStep,
            skipActiveTour,
            finishActiveTour,
            isPageCompleted: () => false,
        }),
        [
            showWelcome,
            isDashboardPause,
            user,
            activeTour,
            activeSteps,
            stepIndex,
            guidanceProgress,
            currentStep,
            targetElement,
            targetElements,
            completionNotice,
            startMainTour,
            startTestOnboardingTour,
            skipMainTour,
            startPageTour,
            handleInteractiveTargetClick,
            nextStep,
            prevStep,
            skipActiveTour,
            finishActiveTour,
        ]
    );

    return <OnboardingContext.Provider value={value}>{checklist ? <ChecklistOnboarding>{children}</ChecklistOnboarding> : children}</OnboardingContext.Provider>;
};
