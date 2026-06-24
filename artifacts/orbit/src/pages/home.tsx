import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, Heart, Sparkles, Infinity, ShieldCheck, Lock, Download } from "lucide-react";

export function Home() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#12100E]">
      <header className="px-6 py-6 md:px-12 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center gap-2 text-xl font-serif font-bold text-foreground">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
            K
          </div>
          Keepup
        </div>
        <div className="flex items-center gap-4">
          <a href={`${basePath}/sign-in`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            Log in
          </a>
          <a href={`${basePath}/sign-up`}>
            <Button className="rounded-full px-6 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
              Get Started
            </Button>
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="px-6 py-20 md:py-32 max-w-5xl mx-auto text-center">
          <Badge className="mb-6 bg-secondary text-secondary-foreground hover:bg-secondary border border-border shadow-sm px-4 py-1.5 text-sm font-medium">
            No subscriptions. $39 once.
          </Badge>
          <h1 className="text-5xl md:text-7xl font-serif font-bold text-foreground tracking-tight leading-[1.1] mb-8">
            A calm, intentional<br />personal CRM.
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto leading-relaxed mb-12 font-light">
            Like a leather-bound address book reimagined for 2026. Stay genuinely connected to the people who matter most.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href={`${basePath}/sign-up`}>
              <Button size="lg" className="h-14 px-8 text-lg rounded-full shadow-lg hover:shadow-xl transition-all hover:-translate-y-1">
                Start keeping up
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </a>
            <p className="text-sm text-muted-foreground mt-4 sm:mt-0 sm:ml-4">
              Free for up to 25 contacts.
            </p>
          </div>
        </section>

        {/* Value Prop */}
        <section className="bg-card border-y border-border py-24 px-6 relative overflow-hidden">
          <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-12 text-center md:text-left">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto md:mx-0">
                <Heart className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-serif font-bold text-foreground">Intentional Cadence</h3>
              <p className="text-muted-foreground leading-relaxed">
                Set a rhythm for different circles of your life. Inner circle every 14 days, distant friends every 6 months. Keepup gently reminds you when it's time to reach out.
              </p>
            </div>
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto md:mx-0">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-serif font-bold text-foreground">Warm Interface</h3>
              <p className="text-muted-foreground leading-relaxed">
                No corporate enterprise software vibes. No pipelines or deal stages. Just a warm, thoughtful space designed for human relationships.
              </p>
            </div>
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto md:mx-0">
                <Infinity className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-serif font-bold text-foreground">Yours Forever</h3>
              <p className="text-muted-foreground leading-relaxed">
                Renting your relationships to subscription software is weird. Pay $39 once and own Keepup forever. Unlimited contacts, zero monthly fees.
              </p>
            </div>
          </div>
        </section>

        {/* Privacy Promise */}
        <section className="px-6 py-20 max-w-4xl mx-auto">
          <div className="bg-card border border-border rounded-3xl p-10 md:p-12 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Lock className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-2xl md:text-3xl font-serif font-bold text-foreground">Our privacy promise</h2>
            </div>
            <p className="text-lg text-muted-foreground leading-relaxed mb-6">
              Your contacts are <span className="text-foreground font-medium">yours</span>. We will never sell your data, share it with advertisers, or use it to train AI models on. No tracking pixels, no third-party analytics on your contact data.
            </p>
            <div className="flex items-start gap-3 text-sm text-muted-foreground">
              <Download className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
              <span>
                <span className="text-foreground font-medium">Export anytime as CSV.</span> One click in Settings — full take-out, no friction. If you ever want to leave, you walk away with everything.
              </span>
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section className="py-24 px-6 max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-serif font-bold text-foreground mb-4">Why we built Keepup</h2>
            <p className="text-muted-foreground text-lg">Most tools are built for sales teams, not human beings.</p>
          </div>
          
          <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
            <div className="grid grid-cols-2 p-8 border-b border-border bg-secondary/50">
              <div className="font-serif font-bold text-lg">Keepup</div>
              <div className="font-serif font-bold text-lg text-muted-foreground">The Others (Dex, Clay)</div>
            </div>
            <div className="divide-y border-border">
              {[
                ["$39 Lifetime payment", "$120-$240 / year"],
                ["Designed for humans", "Designed for networking/sales"],
                ["Calm, manual entry", "Anxious auto-syncing everything"],
                ["Focuses on depth", "Focuses on volume"],
              ].map(([orbit, other], i) => (
                <div key={i} className="grid grid-cols-2 p-6">
                  <div className="flex items-center gap-3 text-foreground font-medium">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    {orbit}
                  </div>
                  <div className="flex items-center text-muted-foreground">
                    {other}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-card border-t border-border py-12 text-center text-muted-foreground">
        <p className="font-serif italic mb-4">"Only connect."</p>
        <p className="text-sm">© 2026 Keepup. All rights reserved.</p>
      </footer>
    </div>
  );
}

function Badge({ children, className }: { children: React.ReactNode, className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full ${className}`}>
      {children}
    </span>
  );
}