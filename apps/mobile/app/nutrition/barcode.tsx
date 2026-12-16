import { Redirect } from 'expo-router';

/** Barcode capture lives inside Snap (live barcode chip + product lookup). */
export default function BarcodeRedirect() {
  return <Redirect href="/snap" />;
}
