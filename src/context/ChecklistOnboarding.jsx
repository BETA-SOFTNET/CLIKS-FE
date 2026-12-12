import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BIT_GUIDES, CHECKLIST_TOURS, readChecklistProgress } from '../config/onboardingChecklist';
import { useAuth } from './auth-context';
import { OnboardingContext, useOnboarding } from './onboarding-context';

const storageKey = owner => `cliks_onboarding_v1:${owner}`;
const guideKey = (tour, step) => `${tour.id}:${step.id}`;
const BIT_TOUR = { id: 'page_bit', title: 'BIT Tool' };
const FIRST_LOGIN_WINDOW = 24 * 60 * 60 * 1000;

function readProgress(owner, user) {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(storageKey(owner))) ?? {};
    } catch {
        // Start with the legacy guide records if the current entry is unreadable.
    }
    const age = Date.now() - Date.parse(user.created_at ?? user.createdAt ?? user.created);
    return {
        ...saved,
        checklistEligible: saved.checklistEligible ?? Boolean(user.is_new_user === true || user.isNewUser === true || (age >= 0 && age <= FIRST_LOGIN_WINDOW)),
        guides: { ...readChecklistProgress(owner), ...saved.guides },
    };
}

function observeGuide(step, setTarget) {
    let target;
    let inView = false;
    let timer;
    let visible = false;
    const isVisible = (element) => {
        if (!element?.isConnected || element.disabled || element.getAttribute('aria-disabled') === 'true') return false;
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0'
            && rect.width > 0 && rect.height > 0;
    };
    const canShow = () => inView && isVisible(target) && !document.querySelector('[data-tour-blocking="true"]');
    const refresh = () => {
        if (!canShow()) {
            clearTimeout(timer);
            timer = undefined;
            if (visible) {
                visible = false;
                setTarget(null);
            }
        } else if (!visible && timer === undefined) {
            timer = window.setTimeout(() => {
                timer = undefined;
                if (canShow()) {
                    visible = true;
                    setTarget(target);
                }
            }, step.visibleDelay);
        }
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
        if (entry?.target !== target) return;
        inView = entry.isIntersecting && entry.intersectionRatio >= 0.75;
        refresh();
    });
    const findTarget = () => {
        const next = [...document.querySelectorAll(step.target)].find(isVisible);
        if (next !== target) {
            observer?.disconnect();
            target = next;
            inView = !observer && Boolean(target);
            if (target) observer?.observe(target);
        }
        refresh();
    };
    findTarget();
    const mutations = new MutationObserver(findTarget);
    mutations.observe(document.body, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'disabled', 'aria-disabled', 'data-tour', 'data-tour-blocking'],
    });
    window.addEventListener('resize', findTarget);
    window.addEventListener('scroll', findTarget, true);
    return () => {
        clearTimeout(timer);
        observer?.disconnect();
        mutations.disconnect();
        window.removeEventListener('resize', findTarget);
        window.removeEventListener('scroll', findTarget, true);
    };
}

function AccountChecklist({ children, owner, user, location, walkthrough }) {
    const [progress, setProgress] = useState(() => readProgress(owner, user));
    const [toolRequest, setToolRequest] = useState(null);
    const [selection, setSelection] = useState(null);
    const [review, setReview] = useState(null);
    const { key: locationKey, pathname } = location;
    const tool = toolRequest?.locationKey === locationKey ? toolRequest.guide : null;
    const tour = tool ? BIT_TOUR : CHECKLIST_TOURS.find(item => item.matchPath(pathname));
    const steps = tool ? [tool] : (tour?.steps ?? []);
    const reviewStep = !tool && review?.locationKey === locationKey && steps.find(item => item.id === review.stepId);
    const step = progress.checklistEligible && !walkthrough.activeTour
        && (reviewStep || steps.find(item => !progress.guides[guideKey(tour, item)]));
    const identifier = step ? guideKey(tour, step) : null;
    const target = selection?.identifier === identifier && selection?.locationKey === locationKey ? selection.element : null;

    useEffect(() => {
        try {
            localStorage.setItem(storageKey(owner), JSON.stringify(progress));
        } catch {
            // Keep checklist progress available for this session.
        }
    }, [owner, progress]);

    useEffect(() => {
        const closeTool = () => setToolRequest(null);
        const openTool = ({ detail }) => {
            const guide = BIT_GUIDES[detail?.tool?.toLowerCase()];
            if (!guide || detail?.open === false || progress.guides[guideKey(BIT_TOUR, guide)]) closeTool();
            else setToolRequest({ guide, locationKey });
        };
        window.addEventListener('cliks:bit-tool-click', openTool);
        window.addEventListener('cliks:bit-toggle-click', closeTool);
        return () => {
            window.removeEventListener('cliks:bit-tool-click', openTool);
            window.removeEventListener('cliks:bit-toggle-click', closeTool);
        };
    }, [locationKey, progress.guides]);

    useEffect(() => {
        if (!step) return;
        return observeGuide(step, (element) => setSelection({ identifier, locationKey, element }));
    }, [step, identifier, locationKey]);

    const complete = (status) => {
        if (!target || !identifier) return;
        setSelection(null);
        if (reviewStep) {
            setReview(null);
            return;
        }
        setProgress(previous => ({
            ...previous, guides: { ...previous.guides, [identifier]: status },
        }));
        if (tool) setToolRequest(null);
    };
    const value = step ? {
        ...walkthrough, showWelcome: false, activeTour: tour, activeSteps: steps,
        currentStep: step, stepIndex: steps.indexOf(step), targetElement: target,
        targetElements: target ? [target] : [],
        nextStep: () => complete('completed'),
        prevStep: () => {
            const previous = steps[steps.indexOf(step) - 1];
            if (previous) setReview({ stepId: previous.id, locationKey });
        },
        handleInteractiveTargetClick: () => complete('completed'),
        finishActiveTour: () => complete('completed'),
        skipActiveTour: () => complete('skipped'),
    } : walkthrough;
    return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export default function ChecklistOnboarding({ children }) {
    const { user, isAuthenticated, isLoading } = useAuth();
    const location = useLocation();
    const walkthrough = useOnboarding();
    const identity = (user?.id === 'sso-user' ? user.user_id : user?.id ?? user?.user_id) ?? user?.email;
    const owner = String(identity ?? '').trim().toLowerCase();
    if (!isAuthenticated || isLoading || !owner) return children;
    return <AccountChecklist key={owner} owner={owner} user={user} location={location} walkthrough={walkthrough}>{children}</AccountChecklist>;
}
