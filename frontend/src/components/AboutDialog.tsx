import { useState } from 'react';
import { Download } from 'lucide-react';
import { useLoad } from '../hooks/useLoad';
import { Button, ErrorNote, Modal } from './ui';

const SOURCE_URL = '/source/liftshift-quellcode.zip';

const DOCUMENTS = {
  license: { label: 'Lizenztext', url: '/source/AGPL-3.0.txt' },
  thirdParty: { label: 'Verwendete Bibliotheken', url: '/source/third-party-licenses.md' },
};

const loadText = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Der Text ist nicht verfügbar. Bitte die Anwendung neu bauen (npm run build).');
  return response.text();
};

export const AboutDialog = ({ onClose }: { onClose: () => void }) => {
  const [document, setDocument] = useState<keyof typeof DOCUMENTS | null>(null);
  if (document) return <TextDialog {...DOCUMENTS[document]} onClose={() => setDocument(null)} />;

  return (
    <Modal title="Über diese App" onClose={onClose} className="max-w-2xl">
      <p>
        LiftShift Home Gym ist eine veränderte Fassung (2026) von LiftShift, ursprünglich entwickelt von Areeb (aree6),
        github.com/aree6/LiftShift.
      </p>
      <p>
        Freie Software unter der GNU Affero General Public License, Version 3 (AGPL-3.0). Du darfst sie nutzen, verändern und
        weitergeben. Es besteht keine Gewährleistung.
      </p>
      <div className="flex flex-col gap-2 rounded-xl bg-raised p-4">
        <p>Der vollständige Quellcode dieser Fassung steht dir kostenlos zu:</p>
        <a href={SOURCE_URL} download className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-black active:bg-accent/80">
          <Download /> Quellcode herunterladen (ZIP)
        </a>
        <p className="text-sm break-all text-muted">Im selben WLAN auch vom eigenen Gerät: {window.location.origin}{SOURCE_URL}</p>
      </div>
      <div className="flex gap-3">
        <Button className="flex-1" onClick={() => setDocument('license')}>{DOCUMENTS.license.label}</Button>
        <Button className="flex-1" onClick={() => setDocument('thirdParty')}>{DOCUMENTS.thirdParty.label}</Button>
      </div>
    </Modal>
  );
};

const TextDialog = ({ label, url, onClose }: { label: string; url: string; onClose: () => void }) => {
  const { data, error } = useLoad(() => loadText(url), url);
  return (
    <Modal title={label} onClose={onClose} className="max-w-3xl">
      <ErrorNote>{error}</ErrorNote>
      <pre className="font-sans text-sm whitespace-pre-wrap">{data}</pre>
    </Modal>
  );
};
