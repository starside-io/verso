import type { DeckIssue } from '@starside-io/verso-runtime'
import { groupIssues, shortMessage } from '../issues'
import { bottomTab, goToIssue, issues, manifest, slides, takenSlideIds } from '../state'
import { Icon } from './Icon'
import { JsonPanel } from './JsonPanel'

const BottomTabs = () => {
  const found = issues.value
  const errors = found.filter((i) => i.severity === 'error').length
  const tab = (id: 'json' | 'issues', label: string) => (
    <button
      type="button"
      class={`bottom-tab${bottomTab.value === id ? ' is-active' : ''}`}
      aria-pressed={bottomTab.value === id}
      onClick={() => {
        bottomTab.value = id
      }}
    >
      {label}
      {id === 'issues' && (
        <span class={`bottom-tab-count${errors ? ' is-error' : found.length ? ' is-warning' : ''}`}>
          {found.length}
        </span>
      )}
    </button>
  )
  return (
    <div class="bottom-tabs">
      {tab('json', 'Slide JSON')}
      {tab('issues', 'Issues')}
    </div>
  )
}

const IssueRow = ({ issue }: { issue: DeckIssue }) => {
  const reachable = !!issue.slideId && takenSlideIds().has(issue.slideId)
  return (
    <li>
      <button
        type="button"
        class={`issue-row is-${issue.severity}`}
        disabled={!reachable}
        onClick={() => goToIssue(issue)}
      >
        <Icon name="alert" size={14} aria-label={issue.severity} />
        <span class="issue-row-text">
          {shortMessage(issue)}
          {issue.hint && <span class="issue-hint"> {issue.hint}</span>}
        </span>
        {issue.path && <span class="issue-row-path">{issue.path}</span>}
      </button>
    </li>
  )
}

const IssuesPanel = () => {
  const m = manifest.value
  const groups = m ? groupIssues(issues.value, m) : []
  const errors = issues.value.filter((i) => i.severity === 'error').length
  const warnings = issues.value.length - errors
  return (
    <div class="json-panel">
      <header class="pane-header pane-header-tight">
        <BottomTabs />
        <span class="pane-hint">
          {issues.value.length > 0 &&
            `${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}`}
        </span>
      </header>
      <div class="issues-panel">
        {groups.length === 0 ? (
          <p class="issues-empty">No issues found. Every slide fits its layout.</p>
        ) : (
          groups.map(({ slideId, issues: list }) => {
            const slide = slideId ? slides.value.get(slideId) : undefined
            return (
              <section class="issue-group" key={slideId ?? '(deck)'}>
                <h3 class="issue-group-title">
                  {slideId ? (slide?.title ?? slideId) : 'Deck'}
                  {slide?.title && <span class="issue-group-id">{slideId}</span>}
                </h3>
                <ul>
                  {list.map((issue, i) => (
                    <IssueRow issue={issue} key={`${issue.code}-${issue.path}-${i}`} />
                  ))}
                </ul>
              </section>
            )
          })
        )}
      </div>
    </div>
  )
}

export const BottomPanel = () =>
  bottomTab.value === 'issues' ? <IssuesPanel /> : <JsonPanel tabs={<BottomTabs />} />
