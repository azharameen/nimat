import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getPushSupportState } from '../../services/messagingService';
import type { PushRegistrationState } from '../../types/app';
import { HubRemindersSection } from '../hub/HubRemindersSection';

export const SettingsRemindersPanel: React.FC = () => {
  const { state, user, updatePreferences, showToast } = useApp();
  const [pushState, setPushState] = useState<PushRegistrationState | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void getPushSupportState().then((res) => {
      if (active) setPushState(res);
    });
    return () => {
      active = false;
    };
  }, [user?.uid, state.preferences.notificationsEnabled]);

  return (
    <HubRemindersSection
      userUid={user?.uid ?? null}
      preferences={state.preferences}
      pushState={pushState}
      reminderBusy={reminderBusy}
      onSetReminderBusy={setReminderBusy}
      onSetPushState={setPushState}
      onUpdatePreferences={updatePreferences}
      onShowToast={showToast}
    />
  );
};
