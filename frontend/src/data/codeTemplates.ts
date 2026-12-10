import type { WorkspaceCodeFile } from '../types/workspace';

export const STARTER_SKETCH = `#include <Arduino.h>

void setup() {
  Serial.begin(115200);
}

void loop() {
  // Add the logic for your circuit here.
}
`;

export function createStarterCodeFiles(): WorkspaceCodeFile[] {
    return [{
        id: 'main.ino',
        name: 'main.ino',
        language: 'ino',
        content: STARTER_SKETCH,
    }];
}

export function languageFromFileName(fileName: string): WorkspaceCodeFile['language'] {
    const extension = fileName.split('.').pop()?.toLowerCase();

    if (extension === 'ino') return 'ino';
    if (extension === 'cpp' || extension === 'cc') return 'cpp';
    if (extension === 'h' || extension === 'hpp') return 'h';
    if (extension === 'c') return 'c';

    return 'txt';
}

export function starterContentForFile(fileName: string): string {
    const language = languageFromFileName(fileName);

    if (language === 'ino') return STARTER_SKETCH;

    if (language === 'cpp') {
        return `#include <Arduino.h>\n\n// Add implementation code here.\n`;
    }

    if (language === 'h') {
        return `#pragma once\n\n// Declarations for this module.\n`;
    }

    if (language === 'c') {
        return `#include <stdint.h>\n\n// Add C implementation code here.\n`;
    }

    return '';
}

