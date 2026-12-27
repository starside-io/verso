import { expect, it } from 'vitest'
import { iconFile } from './icon-file'

it('names the file of an icon', () => {
  expect(iconFile('arrow-up', 'regular')).toBe('regular/arrow-up.svg')
  expect(iconFile('arrow-up', 'bold')).toBe('bold/arrow-up-bold.svg')
})

it.each(['../../__verso/slides?', '..', 'a/b', 'a?', 'a#', '%2e%2e%2fa', ''])(
  'refuses %j as an icon name',
  (name) => {
    expect(iconFile(name, 'regular')).toBeNull()
    expect(iconFile('check', `${name}/`)).toBeNull()
  },
)
