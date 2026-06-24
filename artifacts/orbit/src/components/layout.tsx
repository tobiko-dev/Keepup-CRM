import { Link, useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { LayoutDashboard, Users, UserCircle, LogOut, ArrowUpCircle, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { useGetMe } from "@workspace/api-client-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { data: me } = useGetMe();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const navigation = [
    { name: "Dashboard", href: "/app", icon: LayoutDashboard },
    { name: "Contacts", href: "/app/contacts", icon: Users },
  ];

  const secondaryNavigation = [
    { name: "Account", href: "/app/account", icon: UserCircle },
  ];

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const NavLinks = () => (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-center px-4 py-2 mb-4">
        <img src={`${basePath}/logo.svg`} alt="Keepup" className="h-8 w-8 mr-2" />
        <span className="font-serif text-xl font-bold tracking-tight text-foreground">Keepup</span>
      </div>

      <nav className="flex-1 space-y-1 px-2">
        {navigation.map((item) => {
          const isActive = location === item.href || location.startsWith(`${item.href}/`);
          return (
            <Link key={item.name} href={item.href}>
              <span
                className={`group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
                onClick={() => setIsMobileOpen(false)}
              >
                <item.icon
                  className={`mr-3 flex-shrink-0 h-5 w-5 ${
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                  }`}
                  aria-hidden="true"
                />
                {item.name}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto px-2 pb-4 space-y-1">
        {me && !me.lifetime && (
          <div className="px-3 py-3 mb-4 rounded-md bg-secondary/50 border border-border/50">
            <p className="text-xs font-medium text-foreground mb-1">
              Free Plan ({me.contactCount}/{me.contactLimit} contacts)
            </p>
            <div className="w-full bg-border rounded-full h-1.5 mb-3">
              <div 
                className="bg-primary h-1.5 rounded-full" 
                style={{ width: `${Math.min(100, (me.contactCount / me.contactLimit) * 100)}%` }}
              />
            </div>
            <Link href="/app/upgrade">
              <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => setIsMobileOpen(false)}>
                <ArrowUpCircle className="w-3 h-3 mr-1" />
                Upgrade ($39 lifetime)
              </Button>
            </Link>
          </div>
        )}

        {secondaryNavigation.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.name} href={item.href}>
              <span
                className={`group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
                onClick={() => setIsMobileOpen(false)}
              >
                <item.icon
                  className={`mr-3 flex-shrink-0 h-5 w-5 ${
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                  }`}
                  aria-hidden="true"
                />
                {item.name}
              </span>
            </Link>
          );
        })}
        <button
          onClick={() => signOut({ redirectUrl: basePath || "/" })}
          className="w-full group flex items-center px-3 py-2 text-sm font-medium rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <LogOut className="mr-3 flex-shrink-0 h-5 w-5 text-muted-foreground group-hover:text-foreground" />
          Sign Out
        </button>

        <div className="px-3 py-4 mt-4 border-t border-border flex items-center">
          <div className="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-medium uppercase shrink-0">
            {user?.firstName?.[0] || user?.emailAddresses[0].emailAddress[0]}
          </div>
          <div className="ml-3 overflow-hidden">
            <p className="text-sm font-medium text-foreground truncate">
              {user?.firstName ? `${user.firstName} ${user.lastName}` : "Keepup User"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.emailAddresses[0].emailAddress}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile sidebar */}
      <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="md:hidden absolute top-4 left-4 z-50">
            <Menu className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-72">
          <NavLinks />
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar */}
      <div className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card">
        <NavLinks />
      </div>

      {/* Main content */}
      <div className="flex flex-col flex-1 md:pl-64 h-full overflow-hidden">
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-5xl h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}