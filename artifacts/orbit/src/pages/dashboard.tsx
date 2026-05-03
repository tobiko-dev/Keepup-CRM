import { useGetDashboardStats, useGetFollowUpsDue, useGetGoneCold, useGetUpcomingBirthdays, useGetRecentActivity } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { format, formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { ArrowUpRight, Calendar, UserMinus, Activity, Sparkles } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

function Avatar({ name, color }: { name: string; color: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);

  return (
    <div
      className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white font-medium shadow-sm"
      style={{ backgroundColor: color }}
    >
      {initials}
    </div>
  );
}

export function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: followUps, isLoading: followUpsLoading } = useGetFollowUpsDue();
  const { data: goneCold, isLoading: goneColdLoading } = useGetGoneCold();
  const { data: birthdays, isLoading: birthdaysLoading } = useGetUpcomingBirthdays();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity();

  if (statsLoading || followUpsLoading || goneColdLoading || birthdaysLoading || activityLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-serif font-bold text-foreground">Overview</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  const circleData = stats ? [
    { name: "Inner", value: stats.contactsByCircle.inner, color: "hsl(var(--chart-1))" },
    { name: "Close", value: stats.contactsByCircle.close, color: "hsl(var(--chart-2))" },
    { name: "Casual", value: stats.contactsByCircle.casual, color: "hsl(var(--chart-3))" },
    { name: "Distant", value: stats.contactsByCircle.distant, color: "hsl(var(--chart-4))" },
  ].filter(d => d.value > 0) : [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Overview</h1>
        <p className="text-muted-foreground">Here's the current state of your network.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Network Health</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-serif text-foreground">{stats?.healthScore || 0}<span className="text-xl text-muted-foreground font-sans">/100</span></div>
            <p className="text-xs text-muted-foreground mt-2">
              Based on recent interactions
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Contacts</CardTitle>
            <Sparkles className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-serif text-foreground">{stats?.totalContacts || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">
              In your address book
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Recent Activity</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-serif text-foreground">{stats?.interactionsLast30Days || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">
              Interactions in last 30 days
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowUpRight className="h-5 w-5 text-primary" />
                Follow-ups Due
              </CardTitle>
              <CardDescription>Contacts you haven't spoken with recently based on their cadence.</CardDescription>
            </CardHeader>
            <CardContent>
              {followUps && followUps.length > 0 ? (
                <div className="space-y-4">
                  {followUps.map((item) => (
                    <Link key={item.contact.id} href={`/app/contacts/${item.contact.id}`}>
                      <div className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer border border-transparent hover:border-border">
                        <Avatar name={item.contact.name} color={item.contact.avatarColor} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground truncate">{item.contact.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.contact.company ? `${item.contact.role} at ${item.contact.company}` : item.contact.circle}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-destructive">{item.daysOverdue} days late</p>
                          <p className="text-xs text-muted-foreground">Target: every {item.contact.cadenceDays}d</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>You're all caught up! No follow-ups due.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserMinus className="h-5 w-5 text-muted-foreground" />
                  Gone Cold
                </CardTitle>
              </CardHeader>
              <CardContent>
                {goneCold && goneCold.length > 0 ? (
                  <div className="space-y-4">
                    {goneCold.slice(0, 5).map((item) => (
                      <Link key={item.contact.id} href={`/app/contacts/${item.contact.id}`}>
                        <div className="flex items-center gap-3 p-2 -mx-2 rounded hover:bg-muted/50 transition-colors cursor-pointer">
                          <Avatar name={item.contact.name} color={item.contact.avatarColor} />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-foreground truncate">{item.contact.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              Last: {item.contact.lastInteractionAt ? formatDistanceToNow(new Date(item.contact.lastInteractionAt), { addSuffix: true }) : 'Never'}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    <p>No contacts have gone cold.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  Upcoming Birthdays
                </CardTitle>
              </CardHeader>
              <CardContent>
                {birthdays && birthdays.length > 0 ? (
                  <div className="space-y-4">
                    {birthdays.map((item) => (
                      <Link key={item.contact.id} href={`/app/contacts/${item.contact.id}`}>
                        <div className="flex items-center gap-3 p-2 -mx-2 rounded hover:bg-muted/50 transition-colors cursor-pointer">
                          <Avatar name={item.contact.name} color={item.contact.avatarColor} />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-foreground truncate">{item.contact.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {format(new Date(item.date), "MMMM do")}
                            </p>
                          </div>
                          <div className="text-xs font-medium text-primary">
                            {item.daysUntil === 0 ? "Today!" : `In ${item.daysUntil}d`}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    <p>No birthdays in the next 30 days.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Network by Circle</CardTitle>
            </CardHeader>
            <CardContent>
              {circleData.length > 0 ? (
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={circleData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {circleData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number, name: string) => [value, name]}
                        contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-4 flex-wrap mt-2">
                    {circleData.map((item) => (
                      <div key={item.name} className="flex items-center gap-1.5 text-xs">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-muted-foreground">{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  <p>Add some contacts to see your network breakdown.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {activity && activity.length > 0 ? (
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                  {activity.map((item) => (
                    <div key={item.interaction.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full border border-white bg-secondary text-primary shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] p-3 rounded-lg bg-card border border-border shadow-sm">
                        <div className="flex items-center justify-between mb-1">
                          <Link href={`/app/contacts/${item.contact.id}`}>
                            <span className="font-medium text-sm text-foreground hover:text-primary cursor-pointer transition-colors">
                              {item.contact.name}
                            </span>
                          </Link>
                          <time className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(item.interaction.occurredAt), { addSuffix: true })}
                          </time>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          <span className="capitalize font-medium text-foreground">{item.interaction.kind}</span>: {item.interaction.summary}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground text-sm">
                  <p>No recent activity. Log an interaction to see it here.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}