import type { DeckIssue } from '@starside-io/verso-runtime'
import { shortMessage } from '../issues'
import { Icon } from './Icon'

/** One validation message with its hint, next to the thing it is about. */
export const IssueNote = ({ issue }: { issue: DeckIssue }) => (
  <div class={`issue-note is-${issue.severity}`}>
    <Icon name="alert" size={14} aria-label={issue.severity} />
    <div>
      <div>{shortMessage(issue)}</div>
      {issue.hint && <div class="issue-hint">{issue.hint}</div>}
    </div>
  </div>
)
