import { useState, useEffect, useContext, useCallback } from "react";
import {
    WindowsContainer,
    WindowsLayout,
    Window,
    WindowHeader,
    WindowContent
} from "../../generic/Window";
import { AppContext } from "../../../App";
import "./Timetable.css";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const DAY_NUMS = [1, 2, 3, 4, 5, 6];

function getMonday(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
}

function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
}

function timeToMinutes(t) {
    if (!t) return 0;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
}

function formatHour(mins) {
    return String(Math.floor(mins / 60)).padStart(2, "0") + "h" + String(mins % 60).padStart(2, "0");
}

function subjectColor(subject) {
    const colors = [
        "#4742df","#e05f4a","#48a999","#d4870f",
        "#6c5ce7","#00b894","#e17055","#0984e3",
        "#a29bfe","#fd79a8","#55efc4","#fdcb6e"
    ];
    let hash = 0;
    for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
}

export default function Timetable({ isLoggedIn }) {
    const { fetchTimetable, accountsListState, activeAccount } = useContext(AppContext);
    const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [selected, setSelected] = useState(null);

    useEffect(() => { document.title = "Emploi du temps \u2022 Ecole Directe Plus"; }, []);

    const loadWeek = useCallback(async () => {
        if (!isLoggedIn || !accountsListState?.[activeAccount]) return;
        setLoading(true);
        setError(null);
        setSelected(null);
        const end = addDays(weekStart, 6);
        try {
            const res = await fetchTimetable(weekStart, end);
            if (res?.code === 200) {
                setCourses(res.data || []);
            } else {
                setError("Impossible de charger l'emploi du temps.");
                setCourses([]);
            }
        } catch {
            setError("Erreur lors du chargement.");
            setCourses([]);
        } finally {
            setLoading(false);
        }
    }, [weekStart, isLoggedIn, activeAccount, fetchTimetable, accountsListState]);

    useEffect(() => { loadWeek(); }, [loadWeek]);

    const hasSaturday = courses.some(c => new Date(c.start_date || c.date).getDay() === 6);
    const activeDays = hasSaturday ? DAYS : DAYS.slice(0, 5);
    const activeDayNums = hasSaturday ? DAY_NUMS : DAY_NUMS.slice(0, 5);

    const allMins = courses.flatMap(c => [timeToMinutes(c.start_time), timeToMinutes(c.end_time)]).filter(Boolean);
    const minTime = allMins.length ? Math.floor(Math.min(...allMins) / 60) * 60 : 8 * 60;
    const maxTime = allMins.length ? Math.ceil(Math.max(...allMins) / 60) * 60 : 18 * 60;
    const totalMins = maxTime - minTime || 1;

    const coursesByDay = {};
    for (const dn of activeDayNums) coursesByDay[dn] = [];
    for (const c of courses) {
        const dn = new Date(c.start_date || c.date).getDay();
        if (coursesByDay[dn]) coursesByDay[dn].push(c);
    }

    const hourSlots = [];
    for (let m = minTime; m <= maxTime; m += 60) hourSlots.push(m);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return (
        <div id="timetable">
            <WindowsContainer name="timetable">
                <WindowsLayout direction="row" ultimateContainer={true}>
                    <Window>
                        <WindowHeader>
                            <div className="timetable-header">
                                <h2>Emploi du temps</h2>
                                <div className="timetable-nav">
                                    <button className="timetable-nav-btn" onClick={() => setWeekStart(d => addDays(d, -7))}>\u2039</button>
                                    <span className="timetable-week-label">
                                        Semaine du {weekStart.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                                    </span>
                                    <button className="timetable-nav-btn" onClick={() => setWeekStart(d => addDays(d, 7))}>\u203a</button>
                                    <button className="timetable-today-btn" onClick={() => setWeekStart(getMonday(new Date()))}>Aujourd'hui</button>
                                </div>
                            </div>
                        </WindowHeader>
                        <WindowContent>
                            {loading && (
                                <div className="timetable-loading">
                                    <div className="timetable-spinner" />
                                    <span>Chargement...</span>
                                </div>
                            )}
                            {error && <div className="timetable-error">{error}</div>}
                            {!loading && !error && (
                                <div className="timetable-scroll">
                                    <div className="timetable-grid" style={{ "--cols": activeDays.length }}>
                                        <div className="timetable-day-headers">
                                            <div className="timetable-time-gutter" />
                                            {activeDays.map((day, i) => {
                                                const dayDate = addDays(weekStart, i);
                                                const isToday = dayDate.getTime() === today.getTime();
                                                return (
                                                    <div key={day} className={`timetable-day-header${isToday ? " today" : ""}`}>
                                                        <span className="timetable-day-name">{day}</span>
                                                        <span className="timetable-day-date">
                                                            {dayDate.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div className="timetable-body">
                                            <div className="timetable-time-col">
                                                {hourSlots.map(m => (
                                                    <div key={m} className="timetable-hour-label" style={{ "--pos": `${(m - minTime) / totalMins * 100}%` }}>
                                                        {formatHour(m)}
                                                    </div>
                                                ))}
                                            </div>
                                            {activeDayNums.map((dn, i) => {
                                                const dayDate = addDays(weekStart, i);
                                                const isToday = dayDate.getTime() === today.getTime();
                                                const dayCourses = coursesByDay[dn] || [];
                                                return (
                                                    <div key={dn} className={`timetable-day-col${isToday ? " today-col" : ""}`}>
                                                        {hourSlots.map(m => (
                                                            <div key={m} className="timetable-hour-line" style={{ top: `${(m - minTime) / totalMins * 100}%` }} />
                                                        ))}
                                                        {dayCourses.map((c, idx) => {
                                                            const start = timeToMinutes(c.start_time);
                                                            const end = timeToMinutes(c.end_time);
                                                            const top = (start - minTime) / totalMins * 100;
                                                            const height = Math.max((end - start) / totalMins * 100, 2);
                                                            const color = subjectColor(c.matiere || c.subject || "");
                                                            const isCanceled = c.isAnnule || c.annule;
                                                            const key = `${dn}-${idx}`;
                                                            return (
                                                                <div
                                                                    key={idx}
                                                                    className={`timetable-course${isCanceled ? " canceled" : ""}${selected === key ? " selected" : ""}`}
                                                                    style={{ top: `${top}%`, height: `${height}%`, "--color": color }}
                                                                    onClick={() => setSelected(selected === key ? null : key)}
                                                                >
                                                                    <div className="course-subject">{c.matiere || c.subject}</div>
                                                                    <div className="course-time">{c.start_time?.slice(0,5)} \u2013 {c.end_time?.slice(0,5)}</div>
                                                                    {(c.salle || c.room) && <div className="course-room">{c.salle || c.room}</div>}
                                                                    {(c.prof || c.teacher) && <div className="course-teacher">{c.prof || c.teacher}</div>}
                                                                    {isCanceled && <div className="course-canceled-badge">Annul\u00e9</div>}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        {courses.length === 0 && (
                                            <div className="timetable-empty">Aucun cours cette semaine</div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </WindowContent>
                    </Window>
                </WindowsLayout>
            </WindowsContainer>
        </div>
    );
}
