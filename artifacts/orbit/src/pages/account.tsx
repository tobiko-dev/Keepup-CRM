import { useGetMe } from "@workspace/api-client-react";
import { useClerk } from "@clerk/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Link } from "wouter";
import { Shield, ArrowUpCircle, LogOut } from "lucide-react";

export function Account() {
  const { data: me, isLoading } = useGetMe();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[300px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-2xl mx-auto animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">Account</h1>
        <p className="text-muted-foreground mt-1">Manage your Keepup plan and settings.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subscription Plan</CardTitle>
          <CardDescription>You are currently on the {me?.lifetime ? "Lifetime" : "Free"} plan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-secondary rounded-lg border border-border">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-primary/10 text-primary rounded-full flex items-center justify-center">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium text-foreground">{me?.lifetime ? "Keepup Lifetime" : "Keepup Free"}</p>
                <p className="text-sm text-muted-foreground">
                  {me?.lifetime ? "Unlimited contacts, yours forever." : `Limited to ${me?.contactLimit} contacts.`}
                </p>
              </div>
            </div>
            {me?.lifetime && (
              <div className="bg-green-100 text-green-800 text-xs font-bold px-2.5 py-1 rounded-full dark:bg-green-900/30 dark:text-green-400">
                ACTIVE
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Contact Usage</span>
              <span className="font-medium">{me?.contactCount} / {me?.lifetime ? "Unlimited" : me?.contactLimit}</span>
            </div>
            {!me?.lifetime && (
              <div className="w-full bg-secondary rounded-full h-2">
                <div 
                  className="bg-primary h-2 rounded-full transition-all" 
                  style={{ width: `${Math.min(100, ((me?.contactCount || 0) / (me?.contactLimit || 25)) * 100)}%` }}
                />
              </div>
            )}
          </div>
        </CardContent>
        {!me?.lifetime && (
          <CardFooter className="bg-muted/50 border-t border-border flex justify-between items-center py-4">
            <p className="text-sm text-muted-foreground">Hit your limit? Unlock Keepup forever.</p>
            <Link href="/app/upgrade">
              <Button>
                <ArrowUpCircle className="mr-2 h-4 w-4" />
                Upgrade for $39
              </Button>
            </Link>
          </CardFooter>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Profile Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4 py-3 border-b border-border">
            <div className="text-sm font-medium text-muted-foreground">Email</div>
            <div className="col-span-2 text-sm text-foreground font-medium">{me?.email || "Unknown"}</div>
          </div>
          <div className="grid grid-cols-3 gap-4 py-3">
            <div className="text-sm font-medium text-muted-foreground">Member Since</div>
            <div className="col-span-2 text-sm text-foreground">
              {me?.createdAt ? format(new Date(me.createdAt), "MMMM d, yyyy") : "Unknown"}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => signOut({ redirectUrl: basePath || "/" })}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}