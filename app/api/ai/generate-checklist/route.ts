import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { workDescription, projectType } = body;

    const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

    const prompt = `You are a UK construction health and safety expert. 
Generate a practical pre-work safety checklist for the following 
construction activity: '${workDescription}'. The checklist must comply 
with UK CDM 2015 regulations and HSE guidance. Return exactly 10 
checklist items as a JSON array. Each item must have: 
{ question: string, category: string, required: boolean } 
where category is one of: Safety, Equipment, Environment, 
Documentation, Personnel. Return ONLY the JSON array, no other text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: {
                type: Type.STRING,
                description: "The checklist question",
              },
              category: {
                type: Type.STRING,
                description: "Category: Safety, Equipment, Environment, Documentation, Personnel",
              },
              required: {
                type: Type.BOOLEAN,
                description: "Whether this item is required",
              },
            },
            required: ["question", "category", "required"],
          },
        },
      },
    });

    const items = JSON.parse(response.text || '[]');
    return NextResponse.json({ items });
  } catch (error) {
    console.error('Error generating checklist:', error);
    return NextResponse.json({ error: 'Failed to generate checklist' }, { status: 500 });
  }
}
