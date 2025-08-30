import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { ensureYMD } from '../utils/helpers';

interface DatePickerFieldProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  minDate?: string;
  maxDate?: string;
}

const getDaysInMonth = (year: number, monthZeroBased: number) => {
  return new Date(year, monthZeroBased + 1, 0).getDate();
};

const DatePickerField: React.FC<DatePickerFieldProps> = ({ label, value, onChange, minDate, maxDate }) => {
  const initial = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value) : new Date();
  const [visible, setVisible] = useState(false);
  const [year, setYear] = useState(initial.getFullYear());
  const [month, setMonth] = useState(initial.getMonth()); // 0-11

  const min = minDate ? new Date(minDate) : undefined;
  const max = maxDate ? new Date(maxDate) : undefined;

  const grid = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay(); // 0 Sun - 6 Sat
    const daysInMonth = getDaysInMonth(year, month);
    const days: Array<{ d: number; date: Date } | null> = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      days.push({ d, date: new Date(year, month, d) });
    }
    // pad to multiple of 7
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [year, month]);

  const headerText = useMemo(() => {
    return new Date(year, month, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [year, month]);

  const isDisabled = (date: Date) => {
    if (min && date < new Date(min.getFullYear(), min.getMonth(), min.getDate())) return true;
    if (max && date > new Date(max.getFullYear(), max.getMonth(), max.getDate())) return true;
    return false;
  };

  const selected = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';

  const onPick = (date: Date) => {
    if (isDisabled(date)) return;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    onChange(ensureYMD(`${y}-${m}-${d}`));
    setVisible(false);
  };

  const goMonth = (delta: number) => {
    const newDate = new Date(year, month + delta, 1);
    setYear(newDate.getFullYear());
    setMonth(newDate.getMonth());
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity style={styles.input} onPress={() => setVisible(true)}>
        <Text style={styles.valueText}>{selected || 'YYYY-MM-DD'}</Text>
      </TouchableOpacity>

      <Modal transparent animationType="slide" visible={visible} onRequestClose={() => setVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity style={styles.navBtn} onPress={() => goMonth(-1)}>
                <Text style={styles.navText}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{headerText}</Text>
              <TouchableOpacity style={styles.navBtn} onPress={() => goMonth(1)}>
                <Text style={styles.navText}>›</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.weekHeader}>
              {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((w) => (
                <Text key={w} style={styles.weekHeaderText}>{w}</Text>
              ))}
            </View>

            <View style={styles.grid}>
              {grid.map((cell, idx) => {
                if (!cell) return <View key={idx} style={styles.cell} />;
                const y = cell.date.getFullYear();
                const m = String(cell.date.getMonth() + 1).padStart(2, '0');
                const d = String(cell.date.getDate()).padStart(2, '0');
                const ymd = `${y}-${m}-${d}`;
                const isSel = selected === ymd;
                const disabled = isDisabled(cell.date);
                return (
                  <TouchableOpacity key={idx} style={[styles.cell, isSel && styles.cellSelected, disabled && styles.cellDisabled]} disabled={disabled} onPress={() => onPick(cell.date)}>
                    <Text style={[styles.cellText, isSel && styles.cellTextSelected, disabled && styles.cellTextDisabled]}>{cell.d}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.footerRow}>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setVisible(false)}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { fontSize: 14, color: '#333', marginBottom: 8, fontWeight: '600' },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  valueText: { fontSize: 16, color: '#333' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, width: '92%', padding: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#333' },
  navBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  navText: { fontSize: 22, color: '#333' },
  weekHeader: { flexDirection: 'row' },
  weekHeaderText: { flex: 1, textAlign: 'center', fontWeight: '600', color: '#555', paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.2857%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 6, marginVertical: 2 },
  cellSelected: { backgroundColor: '#1e3c72' },
  cellDisabled: { opacity: 0.4 },
  cellText: { color: '#333' },
  cellTextSelected: { color: '#fff', fontWeight: '700' },
  cellTextDisabled: { color: '#777' },
  footerRow: { alignItems: 'flex-end', marginTop: 8 },
  closeBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#eee', borderRadius: 8 },
  closeText: { color: '#333', fontWeight: '600' },
});

export default DatePickerField; 