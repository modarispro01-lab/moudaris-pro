import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildManualPhases,
  buildPhasesFromLesson,
  isPhaseKey,
  PHASE_KEYS,
  PHASE_LABELS,
  phaseLabel,
} from '@/lib/pedagogy/explicitInstruction';

const fullLesson = {
  title: 'جمع الأعداد إلى 99',
  objective: 'أن يتمكن المتعلم من جمع عددين لا يتجاوز مجموعهما 99.',
  competency: 'حل وضعيات مسألية بسيطة.',
  prerequisites: 'قراءة وكتابة الأعداد إلى 99.',
  materials: 'المعداد، بطاقات الأعداد، السبورة.',
  routine: 'مراجعة جدول الجمع.',
  numbers: 'أكتب 34 + 25 على السبورة.',
  ops: 'إنجاز تمارين 1 و2 من الكتاب.',
  game: 'لعبة «ابحث عن المجموع».',
  independent: 'ينجز كل متعلم التمرين 3 فردياً.',
  subjectName: 'الرياضيات',
  levelName: 'المستوى الثاني',
  lessonNumber: 3,
  durationMinutes: 60,
};

test('the canonical model contains the five Explicit Instruction phases in order', () => {
  assert.deepEqual(PHASE_KEYS, [
    'PREPARATION',
    'MODELING',
    'GUIDED_PRACTICE',
    'INDEPENDENT_PRACTICE',
    'ASSESSMENT_REMEDIATION',
  ]);
  for (const key of PHASE_KEYS) {
    assert.ok(PHASE_LABELS[key].ar.length > 3);
    assert.ok(PHASE_LABELS[key].hint.length > 10);
    assert.equal(phaseLabel(key), PHASE_LABELS[key].ar);
    assert.equal(isPhaseKey(key), true);
  }
  assert.equal(isPhaseKey('HOMEWORK'), false);
});

test('buildPhasesFromLesson produces five ordered phases with exact total duration', () => {
  const phases = buildPhasesFromLesson(fullLesson, { totalMinutes: 60 });
  assert.equal(phases.length, 5);
  assert.deepEqual(
    phases.map((phase) => phase.phase),
    [...PHASE_KEYS],
  );
  assert.deepEqual(
    phases.map((phase) => phase.order),
    [1, 2, 3, 4, 5],
  );
  assert.equal(
    phases.reduce((sum, phase) => sum + phase.durationMinutes, 0),
    60,
  );
  for (const phase of phases) {
    assert.ok(phase.durationMinutes >= 5);
    assert.ok(phase.teacherActivity.trim().length > 0);
    assert.ok(phase.learnerActivity.trim().length > 0);
    assert.equal(phase.origin, 'DERIVED');
  }
});

test('lesson-derived activities reuse source fields instead of inventing content', () => {
  const phases = buildPhasesFromLesson(fullLesson, { totalMinutes: 60 });
  assert.match(phases[0].teacherActivity, /مراجعة جدول الجمع/);
  assert.match(phases[0].teacherActivity, /أن يتمكن المتعلم من جمع عددين/);
  assert.match(phases[1].teacherActivity, /أكتب 34 \+ 25/);
  assert.match(phases[1].teacherActivity, /المعداد/);
  assert.match(phases[2].teacherActivity, /تمارين 1 و2/);
  assert.match(phases[3].learnerActivity, /التمرين 3 فردياً/);
  assert.match(phases[4].teacherActivity, /لعبة «ابحث عن المجموع»/);
});

test('missing source fields are surfaced explicitly, never silently filled', () => {
  const phases = buildPhasesFromLesson(
    { title: 'درس بلا حقول', subjectName: 'اللغة العربية', lessonNumber: 1 },
    { totalMinutes: 45 },
  );
  const allText = phases.map((phase) => `${phase.teacherActivity}\n${phase.learnerActivity}`).join('\n');
  assert.match(allText, /لم ترد تفاصيل في المصدر/);
  assert.match(allText, /الهدف التعلمي غير محدد في المصدر/);
  assert.match(allText, /لم تُحدد الوسائل في المصدر/);
});

test('review lessons use review and synthesis wording', () => {
  const phases = buildPhasesFromLesson(
    { ...fullLesson, lessonNumber: 6 },
    { totalMinutes: 60 },
  );
  assert.match(phases[0].teacherActivity, /مراجعة وتوليف/);
  assert.match(phases[1].teacherActivity, /البنية السابقة/);
  assert.match(phases[4].teacherActivity, /رائز التحقق/);
});

test('French lessons keep French learner instructions', () => {
  const phases = buildPhasesFromLesson(
    { ...fullLesson, subjectName: 'اللغة الفرنسية' },
    { totalMinutes: 60 },
  );
  assert.match(phases[1].learnerActivity, /L'élève observe le modèle/);
  assert.match(phases[2].learnerActivity, /activités guidées/);
});

test('manual phases are labelled and deliberately empty', () => {
  const phases = buildManualPhases(60);
  assert.equal(phases.length, 5);
  assert.equal(
    phases.reduce((sum, phase) => sum + phase.durationMinutes, 0),
    60,
  );
  for (const phase of phases) {
    assert.equal(phase.teacherActivity, '');
    assert.equal(phase.learnerActivity, '');
    assert.equal(phase.origin, 'MANUAL');
    assert.match(phase.notes ?? '', /فارغ/);
  }
});

test('duration is preserved for short and long sessions', () => {
  for (const minutes of [30, 45, 90, 120]) {
    const derived = buildPhasesFromLesson(fullLesson, { totalMinutes: minutes });
    const manual = buildManualPhases(minutes);
    assert.equal(
      derived.reduce((sum, phase) => sum + phase.durationMinutes, 0),
      minutes,
      `derived ${minutes}`,
    );
    assert.equal(
      manual.reduce((sum, phase) => sum + phase.durationMinutes, 0),
      minutes,
      `manual ${minutes}`,
    );
  }
});

test('duration below the five-phase floor is clamped to a valid sequence', () => {
  const phases = buildManualPhases(15);
  assert.equal(
    phases.reduce((sum, phase) => sum + phase.durationMinutes, 0),
    25,
  );
  assert.ok(phases.every((phase) => phase.durationMinutes >= 5));
});
