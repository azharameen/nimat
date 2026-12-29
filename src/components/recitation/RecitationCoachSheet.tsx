import React from 'react';
import { useModals, useNavigation } from '../../context/AppContext';
import { BottomSheet, Button } from '../ui';
import { RecitationCoachPanel } from './RecitationCoachPanel';

export const RecitationCoachSheet: React.FC = () => {
  const { activeRecitationTarget, setActiveRecitationTarget } = useModals();
  const { setActiveTab } = useNavigation();
  const closeRecitationCoach = () => setActiveRecitationTarget(null);

  return (
    <BottomSheet
      open={Boolean(activeRecitationTarget)}
      onClose={closeRecitationCoach}
      title="AI Recitation Coach"
      subtitle={activeRecitationTarget?.referenceLabel}
      desktopVariant="drawer"
      maxWidthClass="md:max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              closeRecitationCoach();
              setActiveTab('recitation');
            }}
          >
            Open Full Tutor Studio
          </Button>
          <Button variant="secondary" size="sm" onClick={closeRecitationCoach}>
            Done
          </Button>
        </div>
      }
    >
      {activeRecitationTarget && (
        <RecitationCoachPanel target={activeRecitationTarget} compact />
      )}
    </BottomSheet>
  );
};
