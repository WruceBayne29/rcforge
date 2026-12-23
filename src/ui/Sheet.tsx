import type { ReactNode } from 'react';
import { describe } from '../model/project';
import type { Design, Project } from '../model/project';
import { BeamSection } from './drawings/BeamSection';
import { ColumnSection, InteractionChart } from './drawings/ColumnDrawings';
import { FootingDrawing, SlabSection } from './drawings/SlabFootingDrawings';
import { fix, num, scheduleWeight } from '../is456';
import { MARK, VERDICT, provisions, schedule, scheduleNote } from './summary';

type Status = 'ok' | 'warn' | 'fail';

function Fig({ n, caption, children }: { n: number; caption: string; children: ReactNode }) {
  return (
    <figure>
      {children}
      <figcaption>
        <b>Fig. {n}</b>
        {caption}
      </figcaption>
    </figure>
  );
}

function Figures({ design }: { design: Design }) {
  switch (design.kind) {
    case 'beam':
      return (
        <Fig n={1} caption="Cross-section to scale, dimensions in mm">
          <BeamSection design={design.result} />
        </Fig>
      );
    case 'column':
      return (
        <>
          <Fig n={1} caption="Cross-section to scale, dimensions in mm">
            <ColumnSection design={design.result} />
          </Fig>
          <Fig n={2} caption="Interaction diagrams from strain compatibility">
            <InteractionChart design={design.result} />
          </Fig>
        </>
      );
    case 'slab':
      return (
        <Fig n={1} caption="Section through a strip one metre wide">
          <SlabSection design={design.result} />
        </Fig>
      );
    case 'footing':
      return (
        <Fig n={1} caption="Plan and section, dimensions in mm">
          <FootingDrawing design={design.result} />
        </Fig>
      );
  }
}

/** The office mark: a beam section with three bars, drawn in the sheet's ink. */
export function Mark() {
  return (
    <svg className="mark" width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
      <rect x="1" y="1" width="20" height="24" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="6.5" cy="19.5" r="2" fill="currentColor" />
      <circle cx="11" cy="19.5" r="2" fill="currentColor" />
      <circle cx="15.5" cy="19.5" r="2" fill="currentColor" />
    </svg>
  );
}

/** The rubber stamp: the one verdict for the whole sheet. */
export function Stamp({ status, small = false }: { status: Status; small?: boolean }) {
  return (
    <div
      // A new key restarts the press animation whenever the verdict changes.
      key={status}
      className={`stamp ${status}${small ? ' small' : ''}`}
      data-status={status}
      role="img"
      aria-label={`Verdict: ${VERDICT[status].toLowerCase()}`}
    >
      <span className="stamp-word">{VERDICT[status]}</span>
      {!small && <span className="stamp-meta">IS 456 : 2000</span>}
    </div>
  );
}

function Cell({ area, label, children }: { area: string; label: string; children: ReactNode }) {
  return (
    <div className={`tb-cell tb-${area}`}>
      <span className="tb-label">{label}</span>
      {children}
    </div>
  );
}

/** The calculation sheet: title block, drawing and verdict, then the working in three columns. */
export function Sheet({
  project,
  design,
  onEdit,
}: {
  project: Project;
  design: Design;
  onEdit: (patch: Partial<Project>) => void;
}) {
  const { sections, checks, status } = design.result;
  const today = new Date().toISOString().slice(0, 10);
  let stepNumber = 0;
  const bars = schedule(design);
  const element = project.element[0].toUpperCase() + project.element.slice(1);
  return (
    <article className="sheet" data-tour="sheet">
      <header className="title-block">
        <div className="tb-cell tb-brand">
          <Mark />
          <span>
            <b>RCForge</b>
            <span className="tb-label">Calculation sheet</span>
          </span>
        </div>
        <Cell area="job" label="Job">
          <input
            className="job-input"
            aria-label="Job title"
            value={project.title}
            onChange={(e) => onEdit({ title: e.target.value })}
          />
        </Cell>
        <Cell area="sheet" label="Sheet">
          <span className="value">1 of 1</span>
        </Cell>
        <Cell area="code" label="Code">
          <span className="value">IS 456 : 2000</span>
        </Cell>
        <Cell area="element" label="Element">
          <span className="value">{element}</span>
        </Cell>
        <Cell area="desc" label="Description">
          <span className="value" title={describe(project)}>
            {describe(project)}
          </span>
        </Cell>
        <Cell area="by" label="Prepared by">
          <input
            className="value"
            aria-label="Prepared by"
            placeholder="Your name"
            value={project.author}
            onChange={(e) => onEdit({ author: e.target.value })}
          />
        </Cell>
        <Cell area="date" label="Date">
          <span className="value">{today}</span>
        </Cell>
      </header>

      <section className="overview">
        <div className="figure">
          <Figures design={design} />
        </div>
        <div className="verdict">
          <Stamp status={status} />
          <h3 className="verdict-heading">Provide</h3>
          <dl className="provide">
            {provisions(design).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3 className="verdict-heading">Checks</h3>
          <table className="checks">
            <tbody>
              {checks.map((c) => (
                <tr key={c.name}>
                  <td className={`mark mark-${c.status}`}>
                    <span aria-hidden="true">{MARK[c.status]}</span>
                    <span className="sr-only">{VERDICT[c.status].toLowerCase()}:</span>
                  </td>
                  <th scope="row">{c.name}</th>
                  <td>{c.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <table className="calc">
        <colgroup>
          <col className="ref" />
          <col />
          <col className="out" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">Calculations</th>
            <th scope="col">Output</th>
          </tr>
        </thead>
        <tbody>
          {sections.flatMap((section, s) => [
            <tr key={`h${s}`} className="heading">
              <td colSpan={3}>
                <span className="sec-no">{s + 1}</span>
                {section.title}
              </td>
            </tr>,
            ...section.steps.map((step) => {
              stepNumber += 1;
              return (
                <tr key={`s${stepNumber}`}>
                  <td className="ref-cell">{step.ref ?? ''}</td>
                  <td className="work">
                    <b>{step.title}</b>
                    {step.lines.map((line, k) => (
                      <span key={k}>{line}</span>
                    ))}
                  </td>
                  <td className={`out-cell ${step.status ?? ''}`}>{step.output ?? ''}</td>
                </tr>
              );
            }),
          ])}
        </tbody>
      </table>

      <h3 className="schedule-heading">
        <span className="sec-no">{sections.length + 1}</span>
        Bar bending schedule
        <span className="schedule-note">Indicative</span>
      </h3>
      <table className="calc schedule">
        <colgroup>
          <col className="mark-col" />
          <col />
          <col className="num-col" />
          <col className="num-col" />
          <col className="num-col wide" />
          <col className="num-col wide" />
          <col className="num-col wide" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Mark</th>
            <th scope="col">Description</th>
            <th scope="col">Bar</th>
            <th scope="col">No.</th>
            <th scope="col">Length, mm</th>
            <th scope="col">Total, m</th>
            <th scope="col">Weight, kg</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((r) => (
            <tr key={r.mark}>
              <td className="ref-cell">{r.mark}</td>
              <td>{r.description}</td>
              <td className="figure-cell">{r.diameter}φ</td>
              <td className="figure-cell">{r.count}</td>
              <td className="figure-cell">{r.length}</td>
              <td className="figure-cell">{fix(r.total, 1)}</td>
              <td className="figure-cell">{fix(r.weight, 1)}</td>
            </tr>
          ))}
          <tr className="total-row">
            <td />
            <td colSpan={5}>{scheduleNote(design)}</td>
            <td className="figure-cell">{num(scheduleWeight(bars))}</td>
          </tr>
        </tbody>
      </table>
      <footer className="footnote">
        <span>
          Limit state design to IS 456 : 2000. A learning tool: have every design checked by a
          qualified engineer before it is built.
        </span>
        <span className="footnote-sheet">Sheet 1 of 1</span>
      </footer>
    </article>
  );
}
