import React from 'react';
import { ProcessStepper } from '../ui/ProcessStepperLineArt';
import { CLIKS_MODULES } from './landingData';

const STEPPER_MODULES = CLIKS_MODULES.map((product) => ({
    id: product.id,
    sectionId: product.targetSection,
    title: product.name,
    subtitle: product.tagline,
    description: product.description,
    features: product.features
}));

const ProductCardsSection = ({ scrollToSection }) => {
    return (
        <section id="sec-products" className="bg-white border-t border-emerald-100/70">
            <ProcessStepper
                heading="Everything Your Money Needs."
                headingMuted="All in One Place."
                steps={STEPPER_MODULES}
                stepLength={28}
                drawSpeed={1.15}
                onExplore={scrollToSection}
            />
        </section>
    );
};

export default ProductCardsSection;
