import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { projectName, logs, issues, deliveries, milestones } = body;

    const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

    const prompt = `You are a professional construction project manager. 
Write a formal weekly progress report for the project '${projectName}'. 
Use the following data from the past 7 days. The report should include: 
Executive Summary, Work Completed This Week, Issues & Risks, 
Deliveries Received, Upcoming Work, and overall project health 
(Green/Amber/Red with reason). Format it professionally in Markdown. 

Data:
Logs: ${JSON.stringify(logs)}
Issues: ${JSON.stringify(issues)}
Deliveries: ${JSON.stringify(deliveries)}
Milestones: ${JSON.stringify(milestones)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
    });

    return NextResponse.json({ report: response.text });
  } catch (error) {
    console.error('Error generating weekly report:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}
