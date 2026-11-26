import { useEffect, useState } from "react";

import { createCourse, getCourses } from "./api/client";
import { useResource } from "./api/useResource";
import { CourseForm } from "./components/CourseForm";
import { CoursesPage } from "./pages/CoursesPage";
import { TasksPage } from "./pages/TasksPage";
import { Icon } from "./ui/Icon";

function pageFromHash() {
  return window.location.hash === "#courses" ? "courses" : "tasks";
}

export function App() {
  const [page, setPage] = useState(pageFromHash);
  const [announcement, announce] = useState("");
  const [showCourse, setShowCourse] = useState(false);
  const [courses, reload] = useResource(getCourses);

  useEffect(() => {
    function updatePage() {
      setPage(pageFromHash());
      announce("");
    }
    window.addEventListener("hashchange", updatePage);
    return () => window.removeEventListener("hashchange", updatePage);
  }, []);

  return (
    <div className="shell">
      <a className="skip-link" href="#workspace" onClick={(event) => {
        event.preventDefault();
        document.getElementById("workspace")?.focus();
      }}>К содержимому</a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><Icon name="logo" /></span>
          <span className="brand-name">Studyflow</span>
        </div>
        <nav className="navigation" aria-label="Навигация">
          <a href="#tasks" aria-current={page === "tasks" ? "page" : undefined}><Icon name="tasks" />Задачи</a>
          <a href="#courses" aria-current={page === "courses" ? "page" : undefined}><Icon name="books" />Дисциплины</a>
        </nav>
      </aside>
      <main id="workspace" className="workspace" tabIndex={-1}>
        <div className="announcement" role="status">{announcement}</div>
        {page === "tasks" ? (
          <TasksPage courses={courses} reloadCourses={reload} announce={announce} onNeedCourse={() => setShowCourse(true)} />
        ) : <CoursesPage courses={courses} reload={reload} announce={announce} />}
      </main>
      {showCourse && (
        <CourseForm onClose={() => setShowCourse(false)} onSave={async (data) => {
          await createCourse(data);
          announce("Дисциплина добавлена. Теперь можно создать задачу.");
          reload();
        }} />
      )}
    </div>
  );
}
