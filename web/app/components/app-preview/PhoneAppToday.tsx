'use client';

import { useRef, useState } from 'react';
import { AlarmClock, CalendarArrowRight, Check, ChevronDown, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2, X } from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { addDaysKey, orderedTasks, useDemo, type DemoTask, type TaskPriority } from '../../state/demoStore';
import { ProgressRingSvg } from './ProgressRingSvg';

const date = CAMPAIGN.demoDate;
const labels = { high: 'High', normal: 'Medium', low: 'Low' };
const control = 'rounded-lg border border-current/15 bg-current/5 px-2 py-2 font-semibold';
const action = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-current/5';

export function PhoneAppToday() {
  const { state, dispatch } = useDemo();
  const [editor, setEditor] = useState<DemoTask | null>(null);
  const [menu, setMenu] = useState<string>();
  const actionDialog = useRef<HTMLDialogElement>(null);
  const tasks = orderedTasks(state.tasksByDate[date] ?? []);
  const done = tasks.filter(task => task.completed).length;
  const progress = tasks.length ? done / tasks.length : 0;
  const focus = tasks.find(task => task.id === state.focusId && !task.completed) ?? tasks.find(task => !task.completed);
  const selectedTask = tasks.find(task => task.id === menu);
  const pinned = selectedTask?.id === state.focusId;
  const rest = state.dayModes[date] === 'break';
  const alarms = Object.keys(state.wakeAlarms).filter(key => key.startsWith(date)).sort();
  const dark = state.demoTheme === 'dark';
  const muted = dark ? 'text-zinc-400' : 'text-slate-600';
  const accent = dark ? 'text-orange-400' : 'text-orange-700';

  return (
    <>
      <div inert={!!selectedTask} className="min-h-0 flex-1 space-y-3 overflow-y-auto phone-scroll pb-2 text-xs">
        <div className="rounded-xl border border-current/15 p-3">
          <p className="mb-2">Fri 8 January</p>
          <div className="flex items-center gap-3">
            <ProgressRingSvg size={48} progress={progress} isDark={dark} percentage />
            <strong className="text-sm">{done} of {tasks.length} tasks done</strong>
          </div>
          {!focus && <p className="mt-2">{rest ? 'Break day. Enjoy your rest.' : tasks.length
            ? 'All done. Enjoy the rest of your day.' : 'What’s one thing you want to finish today?'}</p>}
        </div>
        {!rest && <button type="button" className={control + ' flex w-full items-center justify-center gap-1'}
          onClick={() => setEditor({ id: '', title: '', priority: 'normal', completed: false })}>
          <Plus size={15} /> Add task
        </button>}
        {editor && <form className="space-y-2 rounded-xl border border-current/15 p-3" onSubmit={event => {
          event.preventDefault();
          if (!editor.title.trim()) return;
          const data = { dateStr: date, title: editor.title.trim(), priority: editor.priority, note: editor.note };
          dispatch(editor.id ? { type: 'EDIT_TASK', taskId: editor.id, ...data } : { type: 'ADD_TASK', ...data });
          setEditor(null);
        }}>
          <input autoFocus required aria-label="Task title" placeholder="Task title" value={editor.title}
            onChange={event => setEditor({ ...editor, title: event.target.value })} className={control + ' w-full'} />
          <textarea aria-label="Task note" placeholder="Note (optional)" value={editor.note ?? ''}
            onChange={event => setEditor({ ...editor, note: event.target.value })} className={control + ' w-full'} />
          <div className="grid grid-cols-3 gap-1">
            {(Object.keys(labels) as TaskPriority[]).map(priority => (
              <button key={priority} type="button" aria-pressed={editor.priority === priority}
                className={control + (editor.priority === priority ? ' border-violet-500' : '')}
                onClick={() => setEditor({ ...editor, priority })}>{labels[priority]}</button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditor(null)}>Cancel</button>
            <button type="submit" className={control}>{editor.id ? 'Save changes' : 'Add task'}</button>
          </div>
        </form>}
        {tasks.length > 0 && <div className="divide-y divide-current/10">
          {tasks.map(task => (
            <div key={task.id} className="flex items-start">
              <button type="button" role="checkbox" aria-checked={task.completed} aria-label={task.title}
                className="flex min-h-11 w-8 shrink-0 items-start pt-2.5"
                onClick={() => dispatch({ type: 'TOGGLE_TASK', dateStr: date, taskId: task.id })}>
                <span className={'grid size-5 shrink-0 place-items-center rounded-full border ' +
                  (task.completed ? 'border-emerald-600 bg-emerald-600 text-white' : muted)}>
                  {task.completed && <Check size={13} />}
                </span>
              </button>
              <div className="min-w-0 flex-1 py-2.5">
                <span className={'block text-[13px] leading-[18px] font-medium wrap-break-word ' + (task.completed ? 'line-through ' + muted : '')}>{task.title}</span>
                <span className={'mt-0.5 block text-[10px] ' + muted}>
                  {labels[task.priority]}
                  {focus?.id === task.id && state.focusId === task.id &&
                    <span className={'font-semibold ' + accent}>{' · Pinned focus'}</span>}
                </span>
              </div>
              <button type="button" className={'grid min-h-11 w-8 shrink-0 place-items-center ' + muted}
                aria-label={'Options for ' + task.title} aria-haspopup="dialog"
                onClick={() => {
                  setMenu(task.id);
                  actionDialog.current?.show();
                }}><MoreHorizontal size={17} /></button>
            </div>
          ))}
        </div>}

        {alarms.length > 0 && <section className="rounded-xl border border-current/15 p-3 space-y-3">
          {alarms.length > 0 && <details>
            <summary className="flex cursor-pointer items-center gap-2"><AlarmClock size={16} className="text-teal-600" />
              <span className="flex-1 font-semibold">Alarms ({alarms.length})<small className={'block font-normal ' + muted}>{state.permissions.notifications && state.permissions.exact && state.permissions.screen ? 'Next · ' + alarms[0].slice(11) : 'Paused · Check permissions'}</small></span>
              <ChevronDown size={14} />
            </summary>
            {alarms.map(key => <p key={key} className="mt-2 pl-6">{key.slice(11)} · Scheduled</p>)}
          </details>}
        </section>}
      </div>
      {selectedTask && <div aria-hidden="true" className="absolute inset-0 z-20 bg-black/50" onClick={() => actionDialog.current?.close()} />}
      <dialog ref={actionDialog} aria-label={selectedTask ? 'Options for ' + selectedTask.title : 'Task options'}
        onClose={() => setMenu(undefined)} onKeyDown={event => { if (event.key === 'Escape') actionDialog.current?.close(); }}
        className={'absolute inset-0 z-30 m-auto h-fit max-h-[85%] w-[calc(100%-2rem)] max-w-[22rem] overflow-y-auto rounded-2xl border border-current/15 p-2 text-sm ' +
          (dark ? 'bg-zinc-950 text-zinc-100' : 'bg-white text-zinc-950')}>
        {selectedTask && <>
          <p className="line-clamp-2 px-3 pt-2 pb-3 font-semibold">{selectedTask.title}</p>
          {!selectedTask.completed && <button type="button" className={action} onClick={() => {
            dispatch({ type: 'PIN_TASK', taskId: pinned ? undefined : selectedTask.id });
            actionDialog.current?.close();
          }}>{pinned ? <PinOff size={17} /> : <Pin size={17} />}{pinned ? 'Unpin focus' : 'Pin as focus'}</button>}
          {!selectedTask.completed && !selectedTask.isAlarmTask && !selectedTask.isCalendarEvent && !selectedTask.isExamAuto &&
            state.dayModes[addDaysKey(date, 1)] !== 'break' &&
            <button type="button" className={action} onClick={() => {
              dispatch({ type: 'MOVE_TASK', taskId: selectedTask.id });
              actionDialog.current?.close();
            }}><CalendarArrowRight size={17} />Move to tomorrow</button>}
          <button type="button" className={action} onClick={() => {
            actionDialog.current?.close();
            setEditor(selectedTask);
          }}><Pencil size={17} />Edit</button>
          {!selectedTask.isAlarmTask && <button type="button" className={action + (dark ? ' text-red-400' : ' text-red-700')} onClick={() => {
            if (window.confirm('Delete ' + selectedTask.title + '?')) {
              dispatch({ type: 'DELETE_TASK', dateStr: date, taskId: selectedTask.id });
              actionDialog.current?.close();
            }
          }}><Trash2 size={17} />Delete</button>}
          <button type="button" className={action + ' ' + muted} onClick={() => actionDialog.current?.close()}><X size={17} />Close</button>
        </>}
      </dialog>
    </>
  );
}
