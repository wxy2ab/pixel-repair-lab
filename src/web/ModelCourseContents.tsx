import type { Level, Locale } from '../shared/types'
import { isCourseOverview, isOptionalChallenge, stageLabel } from './lessonTools'
import { modelSubjectCourses } from './modelSubjectCourses'
import { tr } from './text'
import './model-contents.css'

export function ModelSubjectDirectory({ levels, locale, onOpen }: {
  levels: readonly Level[]; locale: Locale; onOpen: (id: string) => void
}) {
  return <nav className="model-subject-directory" aria-label={tr(locale, '五门人工智能课程', 'Five AI courses')}>
    {modelSubjectCourses.map(course => {
      const opener = levels.find(level => level.unit?.id === course.units[0] && isCourseOverview(level))
      if (!opener) return null
      return <button type="button" key={course.id} onClick={() => onOpen(opener.id)}>
        <strong>{course.title[locale]} <span aria-hidden="true">→</span></strong>
        <small>{course.path[locale]}</small>
      </button>
    })}
  </nav>
}

export function ModelCourseContents({ ordered, completed, locale, onOpen }: {
  ordered: Level[]; completed: string[]; locale: Locale; onOpen: (id: string) => void
}) {
  const units = new Map<string, Level[]>()
  for (const level of ordered) {
    if (!level.unit) continue
    const members = units.get(level.unit.id)
    if (members) members.push(level)
    else units.set(level.unit.id, [level])
  }
  const passed = new Set(completed)
  const lessonButton = (level: Level) => <button type="button" key={level.id} data-outline-lesson={level.id}
    onClick={() => onOpen(level.id)}>
    <span className="model-outline-stage">{isOptionalChallenge(level) ? tr(locale, '选做', 'Optional') : stageLabel(level, locale)}</span>
    {level.title[locale]} {passed.has(level.id) && <span aria-label={tr(locale, '已完成', 'Complete')}>✓</span>}
  </button>
  return <details className="model-course-contents">
    <summary>{tr(locale, '查看课程目录', 'Explore the syllabus')}</summary>
    {Array.from(units, ([unitId, lessons]) => {
      const topics = new Map<string, Level[]>()
      for (const level of lessons) {
        if (!level.topic) continue
        const group = topics.get(level.topic.id)
        if (group) group.push(level)
        else topics.set(level.topic.id, [level])
      }
      return <section key={unitId}>
        <h4>{lessons[0].unit!.title[locale]}</h4>
        {lessons.filter(isCourseOverview).map(lessonButton)}
        {Array.from(topics, ([topicId, group]) => {
          const introduction = group.find(level => level.stage === 'explain') ?? group[0]
          return <details key={topicId} className="model-outline-topic">
            <summary><span>{introduction.topic!.title[locale]}</span>
              <small>{group.filter(level => passed.has(level.id)).length}/{group.length}</small></summary>
            <p>{introduction.brief[locale]}</p>
            <div className="model-outline-lessons">{group.map(lessonButton)}</div>
          </details>
        })}
        {lessons.filter(level => !level.topic && !isCourseOverview(level)).map(lessonButton)}
      </section>
    })}
  </details>
}
