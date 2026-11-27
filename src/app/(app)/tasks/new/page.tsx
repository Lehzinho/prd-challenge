import { NewTaskForm } from "./new-task-form";

export default function NewTaskPage() {
  return (
    <section className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">New task</h1>
      <NewTaskForm />
    </section>
  );
}
