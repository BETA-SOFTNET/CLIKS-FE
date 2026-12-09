import React from 'react';
import { useOnboarding } from '../../context/onboarding-context';
import WelcomeOnboardingModal from './WelcomeOnboardingModal';
import SpotlightTourOverlay from './SpotlightTourOverlay';

const OnboardingManager = () => {
    const {
        showWelcome,
        userName,
        skipMainTour,
        activeTour,
        currentStep,
        targetElement,
        targetElements,
        stepIndex,
        activeSteps,
        guidanceStepIndex,
        totalGuidanceSteps,
        completionNotice,
        dismissCompletionNotice,
        handleInteractiveTargetClick,
        nextStep,
        prevStep,
        skipActiveTour,
        finishActiveTour,
    } = useOnboarding();

    return (
        <>
            <WelcomeOnboardingModal
                isOpen={showWelcome && !activeTour}
                userName={userName}
                onSkip={skipMainTour}
            />
            <SpotlightTourOverlay
                isOpen={Boolean(activeTour && currentStep && targetElement)}
                step={currentStep}
                targetElement={targetElement}
                targetElements={targetElements}
                stepIndex={activeTour?.automated ? Math.max(0, guidanceStepIndex - 1) : stepIndex}
                totalSteps={activeTour?.automated ? totalGuidanceSteps : activeSteps.length}
                tourTitle={activeTour?.title}
                automated={Boolean(activeTour?.automated)}
                onNext={nextStep}
                onBack={prevStep}
                onTargetClick={handleInteractiveTargetClick}
                onSkip={skipActiveTour}
                onFinish={finishActiveTour}
            />
            {completionNotice && !activeTour && !showWelcome && (
                <div
                    role="status"
                    style={{
                        position: 'fixed',
                        bottom: '1rem',
                        right: '1rem',
                        zIndex: 10050,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.75rem 1rem',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                        color: '#FFFFFF',
                        boxShadow: '0 12px 30px rgba(6, 78, 59, 0.25)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                    }}
                >
                    <span>{completionNotice}</span>
                    <button
                        type="button"
                        onClick={dismissCompletionNotice}
                        aria-label="Dismiss completion message"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '6px',
                            color: '#FFFFFF',
                            padding: '0.2rem 0.5rem',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        Done
                    </button>
                </div>
            )}
        </>
    );
};

export default OnboardingManager;
