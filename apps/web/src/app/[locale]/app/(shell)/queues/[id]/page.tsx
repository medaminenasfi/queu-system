import { pageTitle, prepareLocale } from '@/lib/page';
import { QueueEditor } from './queue-editor';

export const generateMetadata = pageTitle('queues');

export default async function Page(props: PageProps<'/[locale]/app/queues/[id]'>) {
  await prepareLocale(props);
  return <QueueEditor id={(await props.params).id} />;
}
