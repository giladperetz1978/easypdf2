import { useState, useCallback } from 'react';
import type { Tool } from '@/types/pdf';

interface ToolSettings {
  fontSize: number;
  textColor: string;
  markSize: number;
  strokeWidth: number;
  drawColor: string;
}

const defaultSettings: ToolSettings = {
  fontSize: 16,
  textColor: '#000000',
  markSize: 5,
  strokeWidth: 2,
  drawColor: '#000000',
};

export function useToolSettings() {
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [settings, setSettings] = useState<ToolSettings>(defaultSettings);

  const updateSetting = useCallback(<K extends keyof ToolSettings>(
    key: K,
    value: ToolSettings[K]
  ) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  return {
    activeTool,
    setActiveTool,
    settings,
    updateSetting,
  };
}
