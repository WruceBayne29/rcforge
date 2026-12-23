import { Dialog } from '@base-ui/react/dialog';
import { Popover } from '@base-ui/react/popover';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** "How to read this sheet": what the app does, its conventions and its limits. */
export function About({
  open,
  onOpenChange,
  onTour,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTour: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="veil" />
        <Dialog.Viewport className="dialog-viewport">
          <Dialog.Popup className="note">
            <Dialog.Title className="note-title">How to read this sheet</Dialog.Title>
            <Dialog.Description render={<div />}>
              <p>
                Fill in the form. The sheet is the design, set out the way a hand calculation is:
                the clause in the margin, the working in the middle, and the figure you carry
                forward on the right. It recalculates as you type.
              </p>
              <h3>Conventions</h3>
              <p>
                Limit state method of IS 456 : 2000 with a load factor of 1.5 on dead and imposed
                load. Dimensions are in millimetres, spans in metres, forces in kN and moments in
                kN·m. Moments and shears you enter directly are taken as already factored.
              </p>
              <h3>What it does not do</h3>
              <p>
                It designs one section at a time and does not analyse the structure. It leaves out
                torsion, crack width calculations, redistribution of moments, ductile detailing to
                IS 13920 and load combinations with wind or earthquake. The bar schedule is
                indicative.
              </p>
              <h3>Keys</h3>
              <p className="keys">
                <span>
                  <kbd>1</kbd> Beam
                </span>
                <span>
                  <kbd>2</kbd> Column
                </span>
                <span>
                  <kbd>3</kbd> Slab
                </span>
                <span>
                  <kbd>4</kbd> Footing
                </span>
                <span>
                  <kbd>?</kbd> This note
                </span>
              </p>
            </Dialog.Description>
            <div className="row">
              <button type="button" className="button" onClick={onTour}>
                Show me round
              </button>
              <Dialog.Close className="button solid">Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type Side = 'top' | 'bottom' | 'left' | 'right';
const STEPS: Array<{
  target: string;
  title: string;
  body: string;
  side: Side;
  align: 'start' | 'end';
  /** Large targets get the card inside their top corner instead of beside them. */
  inside?: boolean;
}> = [
  {
    target: 'elements',
    title: 'Pick what you are designing',
    body: 'A beam, a column, a slab or a footing. Each keeps its own inputs, so you can move between them.',
    side: 'bottom',
    align: 'start',
  },
  {
    target: 'inputs',
    title: 'Fill in the form',
    body: 'Section, span, loads and materials. Leave the bar size on "Choose for me" and the program picks bars that fit.',
    side: 'right',
    align: 'start',
  },
  {
    target: 'sheet',
    title: 'Read the calculation',
    body: 'Every step is shown with its clause of IS 456, the working and the result, with a drawing of the section to scale.',
    side: 'bottom',
    align: 'start',
    inside: true,
  },
  {
    target: 'actions',
    title: 'Keep it or pass it on',
    body: 'Load a worked example, save the design, copy a link to it, or download the sheet as a PDF.',
    side: 'bottom',
    align: 'end',
  },
];

/** The first visible element marked with this tour target (the form moves into a drawer on phones). */
function findTarget(name: string): Element | null {
  const all = [...document.querySelectorAll(`[data-tour="${name}"]`)];
  return all.find((el) => el.getBoundingClientRect().width > 0) ?? null;
}

/** First-visit walkthrough: one part of the page at a time, with the rest dimmed. */
export function Tour({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  useLayoutEffect(() => {
    // Only the part of the target that is on screen: the sheet is usually taller than the window.
    const measure = () => {
      const box = findTarget(step.target)?.getBoundingClientRect();
      if (!box) return setRect(null);
      const top = Math.max(box.top, 0);
      const bottom = Math.min(box.bottom, window.innerHeight);
      setRect(new DOMRect(box.left, top, box.width, Math.max(bottom - top, 0)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [step.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (last) onClose();
        else setIndex(index + 1);
      }
      if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onClose]);

  // On a phone the form sits in a bar along the bottom, so the card goes above it.
  const narrow = rect !== null && rect.width > window.innerWidth * 0.9;
  const side: Side = step.target === 'inputs' && narrow ? 'top' : step.side;
  const anchor = rect && {
    getBoundingClientRect: () =>
      step.inside ? new DOMRect(rect.left + 24, rect.top + 24, 1, 1) : rect,
  };

  return (
    <>
      {rect ? (
        <div
          className="tour-frame"
          aria-hidden="true"
          style={{
            left: rect.left - 4,
            top: rect.top - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
        />
      ) : (
        <div className="veil" aria-hidden="true" />
      )}
      <Popover.Root open modal onOpenChange={(open) => !open && onClose()}>
        <Popover.Portal>
          <Popover.Positioner
            className="layer tour-layer"
            anchor={anchor}
            side={step.inside ? 'bottom' : side}
            align={step.align}
            sideOffset={step.inside ? 0 : 14}
            collisionPadding={12}
            positionMethod="fixed"
          >
            <Popover.Popup className="note tour-card" aria-label="Introduction" initialFocus={next}>
              <p className="tour-count">
                {index + 1} of {STEPS.length}
              </p>
              <Popover.Title className="note-title">{step.title}</Popover.Title>
              <Popover.Description>{step.body}</Popover.Description>
              <div className="row">
                <button type="button" className="quiet" onClick={onClose}>
                  Skip
                </button>
                <span className="row-gap" />
                {index > 0 && (
                  <button type="button" className="button" onClick={() => setIndex(index - 1)}>
                    Back
                  </button>
                )}
                <button
                  ref={next}
                  type="button"
                  className="button solid"
                  onClick={() => (last ? onClose() : setIndex(index + 1))}
                >
                  {last ? 'Start' : 'Next'}
                </button>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
