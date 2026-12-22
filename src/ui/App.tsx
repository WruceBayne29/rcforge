import '@fontsource-variable/source-serif-4/opsz.css';
import '@fontsource-variable/source-sans-3/wght.css';
import { Drawer } from '@base-ui/react/drawer';
import { Tabs } from '@base-ui/react/tabs';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { parseProjectText, ProjectFormatError, serializeProject } from '../io/projectFile';
import { decodeProject, payloadFromHash, shareUrl } from '../io/share';
import { EXAMPLES } from '../model/examples';
import { ELEMENTS, defaultProject, describe, solve } from '../model/project';
import type { ElementKind, Project } from '../model/project';
import { BeamForm } from './forms/BeamForm';
import { ColumnForm } from './forms/ColumnForm';
import { FootingForm } from './forms/FootingForm';
import { About, Tour } from './Guide';
import { rasterise } from './rasterise';
import { SlabForm } from './forms/SlabForm';
import { ActionMenu, Icon, MenuGroupLabel, MenuItem, Tip, TipProvider } from './primitives';
import { Sheet, Stamp } from './Sheet';
import { notify, Toasts } from './toast';
import './styles.css';

const STORAGE_KEY = 'rcforge-project';
const TOUR_KEY = 'rcforge-tour-done';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage may be full or disabled; the app works without it.
  }
}

function initialProject(): Project {
  const saved = read(STORAGE_KEY);
  if (saved) {
    try {
      return parseProjectText(saved);
    } catch {
      // Fall through to the default.
    }
  }
  return defaultProject();
}

function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Matches a CSS media query and follows it as the window changes. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const EXAMPLE_GROUPS = ELEMENTS.map((e) => ({
  label: e.label,
  examples: EXAMPLES.filter((x) => x.id.startsWith(`${e.id}-`)),
}));

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'rcforge';

export function App() {
  const [project, setProject] = useState<Project>(initialProject);
  const fileInput = useRef<HTMLInputElement>(null);
  const outcome = useMemo(() => solve(project), [project]);
  const edit = useCallback(
    (patch: Partial<Project>) => setProject((p) => ({ ...p, ...patch })),
    [],
  );

  // Open a design from a share link; keep the last design for the next visit.
  useEffect(() => {
    const load = () => {
      const payload = payloadFromHash(window.location.hash);
      if (!payload) return;
      decodeProject(payload)
        .then((shared) => {
          setProject(shared);
          notify(`Opened the shared design "${shared.title}"`);
        })
        .catch((e: unknown) =>
          notify(e instanceof Error ? e.message : 'Could not open that link', 'error'),
        );
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => write(STORAGE_KEY, serializeProject(project)), 300);
    return () => window.clearTimeout(timer);
  }, [project]);

  const [about, setAbout] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const phone = useMedia('(max-width: 760px)');
  const [tour, setTour] = useState(() => read(TOUR_KEY) !== '1' && !navigator.webdriver);
  const [busy, setBusy] = useState(false);
  const closeTour = useCallback(() => {
    setTour(false);
    write(TOUR_KEY, '1');
  }, []);

  // Number keys switch element; "?" opens the note. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]')) return;
      const element = ELEMENTS[Number(e.key) - 1];
      if (element) edit({ element: element.id });
      else if (e.key === '?') setAbout(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [edit]);

  const downloadPdf = async () => {
    if (!outcome.ok) {
      notify('Correct the inputs before making a PDF', 'error');
      return;
    }
    setBusy(true);
    try {
      // The PDF library is loaded on demand so it does not slow down the first visit.
      const { buildReport, reportFileName } = await import('../io/report');
      const drawings = [...document.querySelectorAll<SVGSVGElement>('.figure svg')];
      const figures = await Promise.all(drawings.map((svg) => rasterise(svg))).catch(() => []);
      buildReport({ project, design: outcome.design, figures }).save(reportFileName(project));
      notify('PDF calculation sheet downloaded');
    } catch (e) {
      console.error(e);
      notify('Could not create the PDF', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openFile = async (file: File) => {
    try {
      setProject(parseProjectText(await file.text()));
      notify(`Opened ${file.name}`);
    } catch (e) {
      notify(e instanceof ProjectFormatError ? e.message : 'Could not read that file', 'error');
    }
  };

  const share = async () => {
    try {
      const url = await shareUrl(project, window.location.href);
      window.history.replaceState(null, '', url);
      try {
        await navigator.clipboard.writeText(url);
        notify('Link copied. Anyone who opens it sees this design.');
      } catch {
        notify('The link is in the address bar, ready to copy');
      }
    } catch {
      notify('Could not create a link', 'error');
    }
  };

  const loadExample = (id: string) => {
    const example = EXAMPLES.find((x) => x.id === id);
    if (example) setProject(example.build());
  };
  const save = () =>
    download(
      `${slug(project.title)}.json`,
      new Blob([serializeProject(project)], { type: 'application/json' }),
    );
  const fileActions: Array<{ label: string; tip: string; keys?: string; run: () => void }> = [
    { label: 'Open', tip: 'Open a design saved as JSON', run: () => fileInput.current?.click() },
    { label: 'Save', tip: 'Save this design as a JSON file', run: save },
    { label: 'Share', tip: 'Copy a link that opens this design', run: () => void share() },
    { label: 'Print', tip: 'Print the sheet alone', run: () => window.print() },
    { label: 'About', tip: 'How to read the sheet', keys: '?', run: () => setAbout(true) },
  ];

  const form = (
    <>
      {project.element === 'beam' && (
        <BeamForm value={project.beam} onChange={(beam) => edit({ beam })} />
      )}
      {project.element === 'column' && (
        <ColumnForm value={project.column} onChange={(column) => edit({ column })} />
      )}
      {project.element === 'slab' && (
        <SlabForm value={project.slab} onChange={(slab) => edit({ slab })} />
      )}
      {project.element === 'footing' && (
        <FootingForm value={project.footing} onChange={(footing) => edit({ footing })} />
      )}
    </>
  );
  const status = outcome.ok ? outcome.design.result.status : null;

  return (
    <TipProvider delay={500}>
      <Tabs.Root
        className="app"
        value={project.element}
        onValueChange={(element) => edit({ element: element as ElementKind })}
      >
        <header className="masthead">
          <div className="wordmark">
            <strong>RCForge</strong>
            <span>Reinforced concrete to IS 456 : 2000</span>
          </div>
          <Tabs.List
            className="elements"
            aria-label="Element to design"
            data-tour="elements"
            activateOnFocus
          >
            {ELEMENTS.map((e, k) => (
              <Tip key={e.id} label={`Design a ${e.label.toLowerCase()}`} keys={String(k + 1)}>
                <Tabs.Tab value={e.id} className="element-tab">
                  {e.label}
                </Tabs.Tab>
              </Tip>
            ))}
          </Tabs.List>
          <div className="actions" data-tour="actions">
            <ActionMenu
              label="Worked examples"
              className="quiet menu-trigger examples-trigger"
              trigger={
                <>
                  Worked examples
                  <Icon name="chevron" />
                </>
              }
            >
              {EXAMPLE_GROUPS.map((group) => (
                <div key={group.label} role="group" aria-label={group.label}>
                  <MenuGroupLabel>{group.label}</MenuGroupLabel>
                  {group.examples.map((x) => (
                    <MenuItem key={x.id} id={x.id} hint={x.note} onClick={() => loadExample(x.id)}>
                      {x.name}
                    </MenuItem>
                  ))}
                </div>
              ))}
            </ActionMenu>
            <span className="file-actions">
              {fileActions.map((a) => (
                <Tip key={a.label} label={a.tip} keys={a.keys}>
                  <button type="button" className="quiet" onClick={a.run}>
                    {a.label}
                  </button>
                </Tip>
              ))}
            </span>
            <ActionMenu
              label="More actions"
              className="quiet menu-trigger more-trigger"
              trigger={<Icon name="more" />}
            >
              {fileActions.map((a) => (
                <MenuItem key={a.label} onClick={a.run} hint={a.tip}>
                  {a.label}
                </MenuItem>
              ))}
            </ActionMenu>
            <button
              type="button"
              className="button solid pdf"
              disabled={busy}
              aria-busy={busy}
              onClick={downloadPdf}
            >
              {/* Both labels are laid out so the button keeps its width while busy. */}
              <span className={busy ? 'swap-out' : undefined}>Download PDF</span>
              <span className={busy ? undefined : 'swap-out'} aria-hidden={!busy}>
                Preparing…
              </span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label="Open a design file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void openFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </header>

        <Tabs.Panel value={project.element} className="workspace">
          {!phone && (
            <aside className="inputs" aria-label="Design inputs" data-tour="inputs">
              {form}
            </aside>
          )}
          <main className="desk">
            {outcome.ok ? (
              <Sheet project={project} design={outcome.design} onEdit={edit} />
            ) : (
              <div className="problems" role="alert">
                <h3>These inputs cannot be designed</h3>
                <ul>
                  {outcome.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </main>
        </Tabs.Panel>

        {phone && (
          <Drawer.Root open={drawer} onOpenChange={setDrawer}>
            <div className="input-bar" data-tour="inputs">
              <div className="input-bar-text">
                <b>{ELEMENTS.find((e) => e.id === project.element)?.label} inputs</b>
                <span>{describe(project)}</span>
              </div>
              <Drawer.Trigger className="button solid">
                <Icon name="sliders" />
                Edit
              </Drawer.Trigger>
            </div>
            <Drawer.Portal>
              <Drawer.Backdrop className="drawer-veil" />
              <Drawer.Viewport className="drawer-viewport">
                <Drawer.Popup className="drawer" aria-label="Design inputs">
                  <div className="drawer-handle" aria-hidden="true" />
                  <div className="drawer-head">
                    <Drawer.Title className="drawer-title">Design inputs</Drawer.Title>
                    {status ? (
                      <Stamp status={status} small />
                    ) : (
                      <span className="drawer-problem">Cannot be designed</span>
                    )}
                    <Drawer.Close className="button">Done</Drawer.Close>
                  </div>
                  <Drawer.Content className="inputs in-drawer">{form}</Drawer.Content>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        )}
        <Toasts />
        <About
          open={about}
          onOpenChange={setAbout}
          onTour={() => {
            setAbout(false);
            setTour(true);
          }}
        />
        {tour && <Tour onClose={closeTour} />}
      </Tabs.Root>
    </TipProvider>
  );
}
