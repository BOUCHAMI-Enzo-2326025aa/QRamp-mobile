import { useLocalSearchParams } from 'expo-router';
import QrCodeDetailScreen from '../../components/screens/QrCodeDetail/QrCodeDetailScreen';

export default function QrCodeRoute() {
  // On récupère l'ID depuis l'URL ici
  const { id } = useLocalSearchParams<{ id: string }>();

  // On le passe au composant
  return <QrCodeDetailScreen/>;
}