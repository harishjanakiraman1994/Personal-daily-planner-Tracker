"use client";
import { useActionState, useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { loginAction, type LoginState } from "./actions";

export function PinForm({ setup, next, businessName }: { setup: boolean; next: string; businessName: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [pin, setPin] = useState("");

  return (
    <form action={action} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Lock className="size-6" aria-hidden />
        </span>
        <h1 className="text-lg font-semibold">{businessName}</h1>
        <p className="text-sm text-muted-foreground">
          {setup ? "Set a 4–6 digit PIN to protect your data." : "Enter your PIN to unlock."}
        </p>
      </div>
      <input type="hidden" name="next" value={next} />
      <Input
        label={setup ? "New PIN" : "PIN"}
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete={setup ? "new-password" : "current-password"}
        pattern="\d{4,6}"
        maxLength={6}
        autoFocus
        required
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.5em]"
        error={!setup ? state.error : undefined}
      />
      {setup && (
        <Input
          label="Confirm PIN"
          name="confirm"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          pattern="\d{4,6}"
          maxLength={6}
          required
          className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.5em]"
          error={state.error}
        />
      )}
      <Button type="submit" className="w-full" disabled={pending || pin.length < 4}>
        {pending ? "Checking…" : setup ? "Set PIN & start" : "Unlock"}
      </Button>
      {!setup && <p className="text-center text-xs text-muted-foreground">Stays unlocked on this device for 30 days.</p>}
    </form>
  );
}
