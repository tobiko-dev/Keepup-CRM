import { useState, useRef, useEffect } from "react";
import { useGetContact, useUpdateContact, useDeleteContact, useListContactInteractions, useLogInteraction, useDeleteInteraction, useSummarizeNotes, useDraftFollowupMessage } from "@workspace/api-client-react";
import { DraftFollowupInputTone } from "@workspace/api-client-react";
import { ContactCircle, InteractionKind } from "@workspace/api-client-react";
import { useRoute, useLocation } from "wouter";
import { format, formatDistanceToNow, differenceInDays } from "date-fns";
import { ArrowLeft, Edit3, Trash2, Phone, Mail, MessageSquare, Coffee, FileText, Gift, Calendar, Building, MapPin, Hash, Sparkles, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { getGetContactQueryKey, getListContactInteractionsQueryKey, getListContactsQueryKey, getGetDashboardStatsQueryKey, getGetMeQueryKey, getGetFollowUpsDueQueryKey, getGetGoneColdQueryKey, getGetRecentActivityQueryKey } from "@workspace/api-client-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function Avatar({ name, color, size = "md" }: { name: string; color: string; size?: "md" | "lg" }) {
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2);
  const sizeClass = size === "lg" ? "w-20 h-20 text-2xl" : "w-12 h-12 text-lg";
  return (
    <div
      className={`flex-shrink-0 rounded-full flex items-center justify-center text-white font-medium shadow-sm ${sizeClass}`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </div>
  );
}

const interactionIconMap: Record<InteractionKind, React.ReactNode> = {
  call: <Phone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  message: <MessageSquare className="h-4 w-4" />,
  meeting: <Coffee className="h-4 w-4" />,
  note: <FileText className="h-4 w-4" />,
  gift: <Gift className="h-4 w-4" />,
  other: <Sparkles className="h-4 w-4" />,
};

const editContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  company: z.string().optional().or(z.literal("")),
  role: z.string().optional().or(z.literal("")),
  location: z.string().optional().or(z.literal("")),
  circle: z.enum(["inner", "close", "casual", "distant"]),
  cadenceDays: z.coerce.number().min(1),
  birthday: z.string().optional().or(z.literal("")),
  notes: z.string().optional(),
  tags: z.string().optional(),
});

function parseTags(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter((t) => t.length > 0 && t.length <= 32),
    ),
  );
}

export function ContactDetail() {
  const [, params] = useRoute("/app/contacts/:id");
  const id = Number(params?.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: contact, isLoading: isContactLoading } = useGetContact(id);
  const { data: interactions, isLoading: isInteractionsLoading } = useListContactInteractions(id);
  
  const updateContact = useUpdateContact();
  const deleteContact = useDeleteContact();
  const logInteraction = useLogInteraction();
  const deleteInteraction = useDeleteInteraction();
  const summarizeNotes = useSummarizeNotes();
  const draftFollowup = useDraftFollowupMessage();
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<string | null>(null);
  const [draftTone, setDraftTone] = useState<DraftFollowupInputTone>(DraftFollowupInputTone.warm);

  const handleSummarize = () => {
    summarizeNotes.mutate({ id }, {
      onSuccess: (r) => setAiSummary(r.text),
      onError: () => toast({ title: "AI is unavailable right now", variant: "destructive" }),
    });
  };

  const handleDraftFollowup = () => {
    draftFollowup.mutate({ id, data: { tone: draftTone, intent: null } }, {
      onSuccess: (r) => setAiDraft(r.text),
      onError: () => toast({ title: "AI is unavailable right now", variant: "destructive" }),
    });
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied to clipboard" });
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [newInteractionKind, setNewInteractionKind] = useState<InteractionKind>(InteractionKind.note);
  const [newInteractionSummary, setNewInteractionSummary] = useState("");

  const form = useForm<z.infer<typeof editContactSchema>>({
    resolver: zodResolver(editContactSchema),
  });

  const initializedForId = useRef<number | null>(null);
  useEffect(() => {
    if (contact && initializedForId.current !== id) {
      initializedForId.current = id;
      form.reset({
        name: contact.name,
        email: contact.email || "",
        phone: contact.phone || "",
        company: contact.company || "",
        role: contact.role || "",
        location: contact.location || "",
        circle: contact.circle,
        cadenceDays: contact.cadenceDays,
        birthday: contact.birthday || "",
        notes: contact.notes || "",
        tags: (contact.tags ?? []).join(", "),
      });
    }
  }, [contact, id, form]);

  const handleEditSubmit = (values: z.infer<typeof editContactSchema>) => {
    updateContact.mutate({
      id,
      data: {
        ...values,
        email: values.email || null,
        phone: values.phone || null,
        company: values.company || null,
        role: values.role || null,
        location: values.location || null,
        birthday: values.birthday || null,
        tags: parseTags(values.tags ?? ""),
      }
    }, {
      onSuccess: (updatedData) => {
        setIsEditOpen(false);
        queryClient.setQueryData(getGetContactQueryKey(id), updatedData);
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Contact updated" });
      },
      onError: () => toast({ title: "Failed to update", variant: "destructive" })
    });
  };

  const handleDelete = () => {
    deleteContact.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFollowUpsDueQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetGoneColdQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentActivityQueryKey() });
        toast({ title: "Contact deleted" });
        setLocation("/app/contacts");
      },
      onError: () => toast({ title: "Failed to delete", variant: "destructive" })
    });
  };

  const handleLogInteraction = () => {
    if (!newInteractionSummary.trim()) return;
    
    logInteraction.mutate({
      id,
      data: {
        kind: newInteractionKind,
        summary: newInteractionSummary,
        occurredAt: new Date().toISOString(),
      }
    }, {
      onSuccess: () => {
        setNewInteractionSummary("");
        queryClient.invalidateQueries({ queryKey: getListContactInteractionsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetContactQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFollowUpsDueQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetGoneColdQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentActivityQueryKey() });
        toast({ title: "Interaction logged" });
      },
      onError: () => toast({ title: "Failed to log interaction", variant: "destructive" })
    });
  };

  const handleDeleteInteraction = (interactionId: number) => {
    deleteInteraction.mutate({ id: interactionId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactInteractionsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetContactQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFollowUpsDueQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetGoneColdQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentActivityQueryKey() });
        toast({ title: "Interaction removed" });
      }
    });
  };

  if (isContactLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-24" />
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex gap-4"><Skeleton className="h-20 w-20 rounded-full" /><Skeleton className="h-20 flex-1" /></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!contact) return <div>Contact not found</div>;

  const daysSinceLastTouch = contact.lastInteractionAt
    ? differenceInDays(new Date(), new Date(contact.lastInteractionAt))
    : null;

  const isOverdue =
    daysSinceLastTouch !== null && daysSinceLastTouch > contact.cadenceDays;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-in fade-in duration-300">
      <Button variant="ghost" className="pl-0 text-muted-foreground hover:text-foreground hover:bg-transparent" onClick={() => setLocation("/app/contacts")}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Contacts
      </Button>

      {/* Header Card */}
      <Card className="border-border shadow-sm overflow-hidden bg-card">
        <div className="h-32 bg-secondary" />
        <CardContent className="p-6 relative pt-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-10 mb-4">
            <div className="flex items-end gap-4">
              <div className="rounded-full ring-4 ring-card bg-card">
                <Avatar name={contact.name} color={contact.avatarColor} size="lg" />
              </div>
              <div className="pb-1">
                <h1 className="text-3xl font-serif font-bold text-foreground">{contact.name}</h1>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="uppercase tracking-wider text-[10px] font-semibold">{contact.circle}</Badge>
                  {isOverdue && daysSinceLastTouch !== null ? (
                    <Badge variant="destructive" className="text-[10px]">Overdue by {daysSinceLastTouch - contact.cadenceDays}d</Badge>
                  ) : contact.lastInteractionAt ? (
                    <Badge variant="secondary" className="text-[10px] text-muted-foreground bg-muted border-none">
                      Last touch: {formatDistanceToNow(new Date(contact.lastInteractionAt), { addSuffix: true })}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px] text-muted-foreground bg-muted border-none">
                      No contact yet
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex gap-2 shrink-0">
              <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Edit3 className="mr-2 h-4 w-4" />
                    Edit
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Edit Contact</DialogTitle>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleEditSubmit)} className="space-y-4">
                      <FormField control={form.control} name="name" render={({ field }) => (
                        <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={form.control} name="circle" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Circle</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="inner">Inner Circle</SelectItem>
                                <SelectItem value="close">Close Circle</SelectItem>
                                <SelectItem value="casual">Casual</SelectItem>
                                <SelectItem value="distant">Distant</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="cadenceDays" render={({ field }) => (
                          <FormItem><FormLabel>Cadence (Days)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={form.control} name="email" render={({ field }) => (
                          <FormItem><FormLabel>Email</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone" render={({ field }) => (
                          <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={form.control} name="company" render={({ field }) => (
                          <FormItem><FormLabel>Company</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="role" render={({ field }) => (
                          <FormItem><FormLabel>Role</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={form.control} name="location" render={({ field }) => (
                          <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="birthday" render={({ field }) => (
                          <FormItem><FormLabel>Birthday (YYYY-MM-DD)</FormLabel><FormControl><Input placeholder="1990-01-01" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                      </div>
                      <FormField control={form.control} name="tags" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tags</FormLabel>
                          <FormControl><Input placeholder="college, mentor, sf-bay" {...field} /></FormControl>
                          <p className="text-[11px] text-muted-foreground">Comma-separated. Used for filtering across your network.</p>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="notes" render={({ field }) => (
                        <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea className="min-h-[100px]" {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <Button type="submit" className="w-full" disabled={updateContact.isPending}>Save Changes</Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Delete {contact.name}?</DialogTitle>
                    <DialogDescription>This action cannot be undone. All interaction history will be lost.</DialogDescription>
                  </DialogHeader>
                  <div className="flex justify-end gap-2 mt-4">
                    <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>Cancel</Button>
                    <Button variant="destructive" onClick={handleDelete} disabled={deleteContact.isPending}>Delete</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Contact Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-border">
            <div className="space-y-3">
              {(contact.role || contact.company) && (
                <div className="flex items-start gap-2 text-sm">
                  <Building className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-foreground">{contact.role} {contact.company && `at ${contact.company}`}</span>
                </div>
              )}
              {contact.location && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-foreground">{contact.location}</span>
                </div>
              )}
              {contact.birthday && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-foreground">{format(new Date(contact.birthday), "MMMM do")}</span>
                </div>
              )}
            </div>
            
            <div className="space-y-3">
              {contact.email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a href={`mailto:${contact.email}`} className="text-primary hover:underline">{contact.email}</a>
                </div>
              )}
              {contact.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a href={`tel:${contact.phone}`} className="text-primary hover:underline">{contact.phone}</a>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase text-muted-foreground tracking-wider mb-2">Target Cadence</div>
              <div className="text-sm">Every <span className="font-semibold text-foreground">{contact.cadenceDays}</span> days</div>
            </div>
          </div>

          {contact.tags && contact.tags.length > 0 && (
            <div className="mt-6 flex items-center gap-2 flex-wrap">
              <Hash className="h-4 w-4 text-muted-foreground" />
              {contact.tags.map((t) => (
                <Badge key={t} variant="outline" className="text-xs">
                  {t}
                </Badge>
              ))}
            </div>
          )}

          {contact.notes && (
            <div className="mt-6 p-4 rounded-lg bg-secondary/50 border border-border">
              <div className="text-xs font-semibold uppercase text-muted-foreground tracking-wider mb-2">Notes</div>
              <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{contact.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Helpers */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="font-serif text-lg font-semibold text-foreground">AI helpers</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Summarize what I know</span>
                <Button size="sm" variant="outline" onClick={handleSummarize} disabled={summarizeNotes.isPending}>
                  {summarizeNotes.isPending ? "Thinking..." : "Summarize"}
                </Button>
              </div>
              {aiSummary && (
                <div className="p-3 rounded-md bg-secondary/60 border border-border">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-foreground leading-relaxed">{aiSummary}</pre>
                  <div className="flex justify-end mt-2">
                    <Button size="sm" variant="ghost" onClick={() => copy(aiSummary)}>Copy</Button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">Draft a follow-up</span>
                <div className="flex items-center gap-2">
                  <Select value={draftTone} onValueChange={(v) => setDraftTone(v as DraftFollowupInputTone)}>
                    <SelectTrigger className="h-8 w-[120px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DraftFollowupInputTone.warm}>Warm</SelectItem>
                      <SelectItem value={DraftFollowupInputTone.casual}>Casual</SelectItem>
                      <SelectItem value={DraftFollowupInputTone.professional}>Professional</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" onClick={handleDraftFollowup} disabled={draftFollowup.isPending}>
                    {draftFollowup.isPending ? "Drafting..." : "Draft"}
                  </Button>
                </div>
              </div>
              {aiDraft && (
                <div className="p-3 rounded-md bg-secondary/60 border border-border">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-foreground leading-relaxed">{aiDraft}</pre>
                  <div className="flex justify-end mt-2">
                    <Button size="sm" variant="ghost" onClick={() => copy(aiDraft)}>Copy</Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Interactions Section */}
      <div className="mt-8 space-y-6">
        <h2 className="text-2xl font-serif font-bold text-foreground">Timeline</h2>

        {/* Log Interaction Form */}
        <Card className="border-primary/20 shadow-sm overflow-hidden bg-card">
          <CardContent className="p-0">
            <div className="flex flex-col sm:flex-row border-b border-border">
              {Object.values(InteractionKind).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setNewInteractionKind(kind)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium transition-colors ${
                    newInteractionKind === kind 
                      ? "bg-primary/10 text-primary border-b-2 border-primary" 
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {interactionIconMap[kind]}
                  <span className="capitalize hidden sm:inline">{kind}</span>
                </button>
              ))}
            </div>
            <div className="p-4">
              <Textarea 
                placeholder={`Log a new ${newInteractionKind}...`} 
                value={newInteractionSummary}
                onChange={(e) => setNewInteractionSummary(e.target.value)}
                className="min-h-[80px] resize-none border-none focus-visible:ring-0 shadow-none px-0 text-base"
              />
              <div className="flex justify-end mt-2">
                <Button 
                  onClick={handleLogInteraction} 
                  disabled={!newInteractionSummary.trim() || logInteraction.isPending}
                  className="rounded-full px-6"
                >
                  {logInteraction.isPending ? "Logging..." : "Log Interaction"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Interaction List */}
        <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:ml-6 md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-border before:to-transparent">
          {isInteractionsLoading ? (
            <div className="space-y-4 pl-12"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
          ) : interactions && interactions.length > 0 ? (
            interactions.map((interaction) => (
              <div key={interaction.id} className="relative pl-12 md:pl-14 group">
                <div className="absolute left-0 top-2 flex items-center justify-center w-10 h-10 md:w-12 md:h-12 rounded-full border-4 border-background bg-secondary text-primary shrink-0 z-10 shadow-sm transition-transform group-hover:scale-110">
                  {interactionIconMap[interaction.kind]}
                </div>
                <Card className="bg-card shadow-sm border-border group-hover:border-primary/30 transition-colors">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold capitalize text-foreground">{interaction.kind}</span>
                        <span className="text-muted-foreground text-sm">•</span>
                        <span className="text-muted-foreground text-sm">
                          {format(new Date(interaction.occurredAt), "MMM d, yyyy")}
                        </span>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onClick={() => handleDeleteInteraction(interaction.id)}>
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{interaction.summary}</p>
                  </CardContent>
                </Card>
              </div>
            ))
          ) : (
            <div className="pl-12 py-8 text-muted-foreground text-sm">
              <p>No interactions yet. Start the conversation!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}