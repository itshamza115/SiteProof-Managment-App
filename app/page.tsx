import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { HardHat, CheckCircle2, FileText, Camera } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <header className="px-6 lg:px-14 h-16 flex items-center border-b bg-white">
        <Link className="flex items-center justify-center" href="/">
          <HardHat className="h-6 w-6 text-slate-900" />
          <span className="ml-2 text-lg font-bold tracking-tight">SiteProof</span>
        </Link>
        <nav className="ml-auto flex gap-4 sm:gap-6">
          <Link href="/login">
            <Button variant="ghost">Log in</Button>
          </Link>
          <Link href="/signup">
            <Button>Get Started</Button>
          </Link>
        </nav>
      </header>
      <main className="flex-1">
        <section className="w-full py-24 md:py-32 lg:py-48 bg-slate-900 text-slate-50">
          <div className="container px-4 md:px-6 mx-auto text-center">
            <div className="max-w-3xl mx-auto space-y-6">
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
                Proof of work, organised.
              </h1>
              <p className="text-lg md:text-xl text-slate-300">
                The mobile-first site record and evidence platform for construction and field teams. 
                Turn messy site activity into an organised project timeline.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                <Link href="/signup">
                  <Button size="lg" className="w-full sm:w-auto bg-white text-slate-900 hover:bg-slate-100">
                    Start Free Trial
                  </Button>
                </Link>
                <Link href="/login">
                  <Button size="lg" variant="outline" className="w-full sm:w-auto bg-transparent border-slate-700 text-white hover:bg-slate-800 hover:text-white">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
        <section className="w-full py-16 md:py-24 bg-white">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-4 bg-slate-100 rounded-full">
                  <Camera className="h-8 w-8 text-slate-900" />
                </div>
                <h3 className="text-xl font-bold">Photo Evidence</h3>
                <p className="text-slate-500">Capture proof from site in real time. Tag photos to projects, issues, and deliveries instantly.</p>
              </div>
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-4 bg-slate-100 rounded-full">
                  <FileText className="h-8 w-8 text-slate-900" />
                </div>
                <h3 className="text-xl font-bold">Daily Site Logs</h3>
                <p className="text-slate-500">Record daily updates quickly from mobile. Use voice-to-text to save time on site.</p>
              </div>
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-4 bg-slate-100 rounded-full">
                  <CheckCircle2 className="h-8 w-8 text-slate-900" />
                </div>
                <h3 className="text-xl font-bold">Compliance & Safety</h3>
                <p className="text-slate-500">Keep safety and compliance records in one place. Complete checklists on the go.</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="flex flex-col gap-2 sm:flex-row py-6 w-full shrink-0 items-center px-4 md:px-6 border-t bg-white">
        <p className="text-xs text-slate-500">© 2026 SiteProof. All rights reserved.</p>
      </footer>
    </div>
  );
}
