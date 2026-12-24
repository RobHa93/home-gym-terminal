import { Component, type ReactNode } from 'react';
import { Button } from './ui';

/** Im Kiosk gibt es keine Neuladen-Taste. Ein Fehler darf deshalb nie eine leere Seite hinterlassen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="grid h-full place-content-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">Da ist etwas schiefgelaufen</h1>
        <p className="text-muted">Gespeicherte Trainings sind davon nicht betroffen.</p>
        <Button variant="primary" onClick={() => window.location.reload()}>Neu laden</Button>
      </main>
    );
  }
}
