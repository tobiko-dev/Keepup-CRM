import { useCreateCheckout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Shield } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export function Upgrade() {
  const createCheckout = useCreateCheckout();
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleUpgrade = () => {
    setIsLoading(true);
    createCheckout.mutate(undefined, {
      onSuccess: (data) => {
        window.location.href = data.url;
      },
      onError: () => {
        setIsLoading(false);
        toast({
          title: "Error",
          description: "Could not start checkout process.",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center p-4 animate-in fade-in duration-500">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6">
          <Shield className="h-8 w-8 text-primary" />
        </div>
        
        <div className="space-y-4">
          <h1 className="text-4xl font-serif font-bold text-foreground tracking-tight">Own your network.</h1>
          <p className="text-lg text-muted-foreground">
            No subscriptions. No renting your relationships. Pay once, and Keepup is yours forever.
          </p>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-xl p-8 text-left relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-16 translate-x-16" />
          
          <div className="flex justify-between items-baseline mb-6">
            <div>
              <h2 className="text-2xl font-serif font-bold text-foreground">Lifetime</h2>
              <p className="text-sm text-muted-foreground">One-time payment</p>
            </div>
            <div className="text-4xl font-bold font-serif text-foreground">
              $39
            </div>
          </div>

          <div className="space-y-4 my-8">
            {[
              "Unlimited contacts",
              "Unlimited interactions",
              "Future updates included",
              "Support indie software"
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                <span className="text-foreground">{feature}</span>
              </div>
            ))}
          </div>

          <Button 
            className="w-full text-lg h-14 font-medium" 
            onClick={handleUpgrade}
            disabled={isLoading}
          >
            {isLoading ? "Starting checkout..." : "Upgrade Now"}
          </Button>
          <p className="text-center text-xs text-muted-foreground mt-4">
            Secure payment powered by Stripe.
          </p>
        </div>
      </div>
    </div>
  );
}