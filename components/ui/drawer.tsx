"use client";

import { Drawer as Primitive } from "vaul";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function AppDrawer({ open, onOpenChange, title, description, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className="drawer-overlay" />
        <Primitive.Content className="drawer-content">
          <div className="drawer-handle" />
          <div className="drawer-inner">
            <Primitive.Close asChild><button type="button" className="icon-button drawer-close" aria-label="Close drawer"><X size={17} /></button></Primitive.Close>
            <Primitive.Title className="drawer-title">{title}</Primitive.Title>
            <Primitive.Description className="drawer-description">{description}</Primitive.Description>
            {children}
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

