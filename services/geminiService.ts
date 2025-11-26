import { GoogleGenAI } from "@google/genai";

export const suggestWatermarkText = async (
  base64Image: string, 
  mimeType: string
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  
  if (!apiKey) {
    throw new Error("API Key is missing. Please configure your environment.");
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    // We use the 2.5 flash model for speed and vision capabilities
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image
            }
          },
          {
            text: "Analyze this image and suggest a short, professional 2-3 word watermark text that describes the content (e.g., 'Sunset Beach', 'Urban Architecture'). Do not include the copyright symbol. Keep it concise."
          }
        ]
      }
    });

    return response.text?.trim() || "Watermark";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate AI suggestion.");
  }
};