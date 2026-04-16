import React, { useEffect, useMemo, useState } from 'react';
import { SafeAreaView, View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { io } from 'socket.io-client';

const BACKEND_URL = 'http://YOUR_BACKEND_IP:4000';

const initialZones = {
  zone1: { status: 'safe', temp: 0, flame: 0 },
  zone2: { status: 'safe', temp: 0, flame: 0 },
  zone3: { status: 'safe', temp: 0, flame: 0 }
};

const colorByStatus = (status) => {
  if (status === 'danger') return '#ef4444';
  if (status === 'warning') return '#facc15';
  return '#22c55e';
};

const pathText = (path) => path?.length ? path.join(' -> ') : 'No safe path currently available';

export default function App() {
  const [snapshot, setSnapshot] = useState({ state: 'Idle State', zones: initialZones, smoke: 0, recommendedPath: [] });
  const [trappedUsers, setTrappedUsers] = useState([]);
  const [form, setForm] = useState({ userId: 'user-1', name: 'Occupant', zone: 'zone1', isTrapped: false });

  const socket = useMemo(() => io(BACKEND_URL, { transports: ['websocket'] }), []);

  useEffect(() => {
    socket.on('system:update', (data) => {
      setSnapshot((prev) => ({ ...prev, ...data, zones: { ...initialZones, ...(data?.zones || {}) } }));
    });
    socket.on('firefighter:view', (payload) => setTrappedUsers(payload?.trappedUsers || []));
    return () => socket.disconnect();
  }, [socket]);

  const submitLocation = async () => {
    await fetch(`${BACKEND_URL}/api/users/location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Multi-Zone Fire Guidance</Text>
        <Text>State: {snapshot.state}</Text>
        <Text>Smoke: {snapshot.smoke}</Text>

        <View style={styles.zonesRow}>
          {Object.entries(snapshot.zones || {}).map(([zone, data]) => (
            <View key={zone} style={[styles.zoneCard, { backgroundColor: colorByStatus(data.status) }]}>
              <Text style={styles.zoneTitle}>{zone.toUpperCase()}</Text>
              <Text>Temp: {data.temp} C</Text>
              <Text>Flame: {data.flame}</Text>
              <Text>{data.status}</Text>
            </View>
          ))}
        </View>

        <View style={styles.box}>
          <Text style={styles.sectionTitle}>Evacuation Guidance</Text>
          <Text style={styles.path}>{pathText(snapshot.recommendedPath)}</Text>
        </View>

        <View style={styles.box}>
          <Text style={styles.sectionTitle}>Send My Location</Text>
          <TextInput style={styles.input} placeholder="user id" value={form.userId} onChangeText={(v) => setForm({ ...form, userId: v })} />
          <TextInput style={styles.input} placeholder="name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <TextInput style={styles.input} placeholder="zone1/zone2/zone3" value={form.zone} onChangeText={(v) => setForm({ ...form, zone: v })} />
          <TouchableOpacity style={styles.button} onPress={() => setForm({ ...form, isTrapped: !form.isTrapped })}>
            <Text style={styles.buttonText}>{form.isTrapped ? 'Trapped: YES' : 'Trapped: NO'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.button2]} onPress={submitLocation}>
            <Text style={styles.buttonText}>Update Location</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.box}>
          <Text style={styles.sectionTitle}>Firefighter Mode</Text>
          {trappedUsers.length === 0 ? <Text>No trapped users reported.</Text> : trappedUsers.map((u) => (
            <Text key={u._id || u.userId}>{u.name || u.userId} at {u.zone}</Text>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  zonesRow: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  zoneCard: { flex: 1, borderRadius: 10, padding: 8 },
  zoneTitle: { fontWeight: '700', marginBottom: 6 },
  box: { backgroundColor: '#fff', borderRadius: 10, padding: 12, borderColor: '#cbd5e1', borderWidth: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  path: { fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 8, marginBottom: 8 },
  button: { backgroundColor: '#1d4ed8', borderRadius: 8, padding: 10, marginBottom: 8 },
  button2: { backgroundColor: '#059669' },
  buttonText: { color: 'white', textAlign: 'center', fontWeight: '700' }
});
