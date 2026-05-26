import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { workCompleted, weather, workforceCount, issuesEncountered, materialsUsed, safetyNotes, nextSteps } = body;

    const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

    const prompt = `You are a professional construction site manager. 
Based on these daily site log details, write a concise, professional 2-3 paragraph executive summary suitable for a client report. 
Be factual, clear and professional. 

Details:
- Work Completed: ${workCompleted}
- Weather: ${weather}
- Workforce Count: ${workforceCount}
- Issues Encountered: ${issuesEncountered}
- Materials Used: ${materialsUsed}
- Safety Notes: ${safetyNotes}
- Next Steps: ${nextSteps}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
    });

    return NextResponse.json({ summary: response.text });
  } catch (error) {
    console.error('Error generating log summary:', error);
    return NextResponse.json({ error: 'Failed to generate summary' }, { status: 500 });
  }
}
