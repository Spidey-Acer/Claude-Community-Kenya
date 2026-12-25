"use client"

import { useEffect } from "react"
import { CircleCheck, CircleX, X } from "lucide-react"

export interface ToastMessage {
  tone: "go" | "fail"
  text: string
}

/** A passing confirmation. A failure stays until dismissed. */
export function Toast({ message, onDismiss }: { message: ToastMessage | null; onDismiss: () => void }) {
  useEffect(() => {
    if (message?.tone !== "go") return
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [message, onDismiss])

  const Icon = message?.tone === "fail" ? CircleX : CircleCheck
  return (
    <div className="adm-toasts" role="status">
      {message && (
        <div className="adm-toast">
          <Icon size={16} data-tone={message.tone} aria-hidden="true" />
          {message.text}
          <button type="button" className="adm-btn" data-variant="ghost" data-icon aria-label="Dismiss" onClick={onDismiss}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
