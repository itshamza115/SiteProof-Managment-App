import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { title, description, type, severity, locationText } = body;

    const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

    const prompt = `You are a UK construction health and safety expert familiar with CDM 2015 regulations. Based on this site issue, provide: 
1) A risk level rating (Low/Medium/High/Critical) with justification, 
2) The top 3 immediate actions the site manager should take, 
3) Whether this incident may need to be reported under RIDDOR regulations and why. Be specific and practical. 

Issue details:
- Title: ${title}
- Description: ${description}
- Type: ${type}
- Severity: ${severity}
- Location: ${locationText}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: {
              type: Type.STRING,
              description: "The risk level rating (Low/Medium/High/Critical) with justification",
            },
            immediateActions: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
              },
              description: "The top 3 immediate actions the site manager should take",
            },
            riddorNote: {
              type: Type.STRING,
              description: "Whether this incident may need to be reported under RIDDOR regulations and why",
            },
          },
          required: ["riskLevel", "immediateActions", "riddorNote"],
        },
      },
    });

    const result = JSON.parse(response.text || '{}');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error generating risk assessment:', error);
    return NextResponse.json({ error: 'Failed to generate risk assessment' }, { status: 500 });
  }
}
