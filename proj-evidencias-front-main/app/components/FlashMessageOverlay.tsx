"use client";

type FlashMessageOverlayProps = {
  message: string;
};

export function FlashMessageOverlay({ message }: FlashMessageOverlayProps) {
  if (!message) return null;

  return (
    <div className="confirm-modal-backdrop flash-message-backdrop" role="status" aria-live="polite">
      <div className="confirm-modal flash-message-modal">
        <p className="flash-message-text">{message}</p>
      </div>
    </div>
  );
}
