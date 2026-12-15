import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { addPhoto, deletePhoto, getHealthPrefs, listPhotos, setHealthPref } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

const CONSENT_KEY = 'progress_photos';

export default function Photos() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [photos, setPhotos] = useState<{ id: string; localUri: string; localDate: string }[]>([]);
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!db || !account) return;
    listPhotos(db, account.id).then(setPhotos);
    getHealthPrefs(db, account.id).then((prefs) => setConsented(!!prefs[CONSENT_KEY]));
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function grantConsent() {
    if (!db || !account) return;
    await setHealthPref(db, account.id, CONSENT_KEY, true);
    setConsented(true);
  }

  async function revokeConsent() {
    if (!db || !account) return;
    await setHealthPref(db, account.id, CONSENT_KEY, false);
    setConsented(false);
  }

  async function capture(from: 'camera' | 'library') {
    if (!db || !account || !consented || busy) return;
    setBusy(true);
    try {
      if (from === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return;
        const shot = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: true, aspect: [3, 4] });
        if (shot.canceled || !shot.assets[0]?.uri) return;
        await addPhoto(db, account.id, shot.assets[0].uri, todayISO());
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) return;
        const shot = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, allowsEditing: true, aspect: [3, 4] });
        if (shot.canceled || !shot.assets[0]?.uri) return;
        await addPhoto(db, account.id, shot.assets[0].uri, todayISO());
      }
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <StackHeader title="Photos" />
      <Title subtitle="Private progress photos stay on this device. Nothing is uploaded.">Progress photos</Title>

      {!consented ? (
        <Note
          title="Consent required"
          body="Photos are optional. FORMIQ will not estimate body fat from them. Grant consent only if you want local capture."
        />
      ) : (
        <Note
          title="Local only"
          body="URIs are stored in on-device SQLite. Deleting a row removes the database entry; clear the camera roll separately if needed."
        />
      )}

      {!consented ? (
        <Button label="I consent to local progress photos" onPress={grantConsent} />
      ) : (
        <View style={{ gap: 10, marginBottom: 16 }}>
          <Button label={busy ? 'Working…' : 'Take photo'} onPress={() => capture('camera')} />
          <Button label="Choose from library" onPress={() => capture('library')} />
          <PressScale accessibilityRole="button" onPress={revokeConsent} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: theme.warning, fontWeight: '700' }}>Revoke consent (keeps existing photos)</Text>
          </PressScale>
        </View>
      )}

      {photos.length === 0 ? (
        <Text style={{ color: theme.muted }}>No photos saved.</Text>
      ) : (
        photos.map((photo, index) => (
          <StaggerItem key={photo.id} index={index + 1}>
            <PressScale
              onPress={async () => {
                if (!db || !account) return;
                await deletePhoto(db, account.id, photo.id);
                load();
              }}
              style={{ marginBottom: 12 }}
            >
              <Image source={{ uri: photo.localUri }} style={{ height: 200, borderRadius: 20 }} />
              <Text style={{ color: theme.muted, marginTop: 6 }}>{photo.localDate} · tap to delete</Text>
            </PressScale>
          </StaggerItem>
        ))
      )}
    </Screen>
  );
}
