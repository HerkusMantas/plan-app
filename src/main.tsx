import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// React Flow's stylesheet must load before ours so our rules win at equal specificity.
import '@xyflow/react/dist/style.css';
import './styles.css';
import { App } from './App';
import { loadSettings } from './settings/settings';
import { createStorage } from './storage';

// Settings are loaded before the first render because the storage adapter depends on
// the workspace folder, and creating it later would mean handling a "no storage yet"
// state in every component.
const { settings, warning } = await loadSettings();
const storage = createStorage(settings.workspaceFolder);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App storage={storage} settings={settings} settingsWarning={warning} />
  </StrictMode>,
);
