import { GoogleGenAI, Type } from "@google/genai";
import { SystemAction, SystemActionType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function processVoiceCommand(command: string): Promise<SystemAction> {
  if (!process.env.GEMINI_API_KEY) {
    return {
      type: SystemActionType.UNKNOWN,
      description: "CORE_OFFLINE: GEMINI_API_KEY is not configured in environment.",
      spokenResponse: "System ka dimagh kaam nahi kar raha, API key missing hai.",
      logicPreview: "AUTH_FAILURE: check .env configuration.",
      parameters: {}
    };
  }
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Interpret the following voice command for Haris Ahmed's AMO OS.
      Return a structured JSON object reflecting the specific automation intent.
      
      CRITICAL_DIRECTIVE: You MUST provide the "spokenResponse" field in the URDU language (Urdu script preferred, or clear romanized Urdu). This is for verbal communication. Even if the user speaks English, your confirmation MUST be in Urdu.
      
      User Command: "${command}"`,
      config: {
        systemInstruction: `You are AMO Core, the intelligence behind Haris Ahmed's personal AI OS.
        Your goal is to translate voice commands into precise system actions.
        
        Available Action Types:
        - MANAGE_FILES: Logic for searching, moving, creating (filename, action: 'create'), or organizing files.
        - OFFICE_EXCEL: Logic for database analysis, report generation, or spreadsheet creation.
        - OFFICE_PPT: Logic for slide deck construction or visualization planning.
        - BROWSER_OP: Logic for web searching (query), navigation, or scraping data.
        - MESSAGING: Logic for WhatsApp or Facebook interactions (recipient, content).
        - SYSTEM_CMD: Logic for hardware control (shutdown, volume, status checks).
        - SCHEDULE_TASK: Logic for scheduling a delayed action or interval. (targetAction, delayInMinutes, intervalInMinutes).
        - UI_SCROLL: Logic for scrolling the interface. (direction: 'up', 'down', 'top', 'bottom').
        - MEDIA_ACCESS: Logic for streaming media, YouTube searches, or opening YouTube URLs. (query, url).
        - SETTINGS_TOGGLE: Logic for toggling system settings like Urdu mode or voice response, or opening/closing the settings menu. (setting: 'urdu' | 'voice' | 'open' | 'close', state: boolean).
        - MEDIA_CONTROL: Logic for controlling the video player (operation: 'play' | 'pause' | 'stop' | 'volume', value: number).
        - FS_SYNC: Logic for synchronizing the virtual file system with a local directory. (mode: 'ONE_WAY_UPLOAD' | 'ONE_WAY_DOWNLOAD' | 'TWO_WAY', folderName).

        Guidelines:
        - If the user asks for a file, assume action: 'create' if not existing.
        - For settings, 'urdu' refers to the Urdu interface language, and 'voice' refers to auditory feedback (voiceEnabled).
        - 'open' and 'close' are used to show or hide the settings modal.
        - Extract 'state' as true/false based on user phrases like "turn on", "enable", "activate" vs "turn off", "disable", "deactivate". For 'open'/'close', state can be true.
        - For social messages, extract the recipient and message body.
        - For browsing, extract the high-level search query.
        - For scheduling, extract 'delayInMinutes' (e.g. "in 5 minutes") and 'targetAction' (the command to run).
        - For scrolling, extract 'direction'.
        - Always return JSON matching the SystemAction interface.
        - SpokenResponse MANDATORY: Translate the confirmation of what you are doing into URDU.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: {
              type: Type.STRING,
              enum: Object.values(SystemActionType),
            },
            description: { type: Type.STRING },
            spokenResponse: { 
              type: Type.STRING,
              description: "A short, sleek, AI-like verbal confirmation for the user."
            },
            parameters: { 
              type: Type.OBJECT,
              properties: {
                filename: { type: Type.STRING },
                action: { type: Type.STRING },
                query: { type: Type.STRING },
                recipient: { type: Type.STRING },
                content: { type: Type.STRING },
                targetAction: { type: Type.STRING },
                delayInMinutes: { type: Type.NUMBER },
                intervalInMinutes: { type: Type.NUMBER },
                direction: { type: Type.STRING },
                url: { type: Type.STRING },
                setting: { type: Type.STRING },
                state: { type: Type.BOOLEAN },
                operation: { type: Type.STRING },
                value: { type: Type.NUMBER },
                mode: { type: Type.STRING }
              }
            },
            logicPreview: { type: Type.STRING }
          },
          required: ["type", "description", "parameters"]
        }
      },
    });

    return JSON.parse(response.text || '{}') as SystemAction;
  } catch (error: any) {
    console.error("Gemini Critical Failure:", error);
    return {
      type: SystemActionType.UNKNOWN,
      description: "NEURAL_LINK_BROKEN: Failed to process cognitive input.",
      spokenResponse: "Maaf kijiye, system processing mein masla aa raha hai.",
      logicPreview: `ERROR_TRACE: ${error?.message || "Unknown error during generative sequence"}`,
      parameters: {}
    };
  }
}
