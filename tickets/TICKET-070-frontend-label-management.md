# TICKET-070: Frontend - Label Management & Usage

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-070                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Frontend / Labels                          |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-069 (Label CRUD APIs)               |

---

## Description

Build Label Management UI and integrate labels into task cards, task forms, and board filters on the frontend.

### Main mission:
1. Label management in project settings (CRUD with color picker)
2. Label selector in task form (multi-select with color preview)
3. Label display on task cards (colored dots/chips)
4. Filter by label on board and task list

---

## Acceptance Criteria

- [ ] Label management page in project settings: create, edit, delete labels
- [ ] Color picker component for label color selection
- [ ] Each label displays: color dot/swatch + name + task count
- [ ] Delete label with confirmation dialog
- [ ] Task form has label selector: multi-select dropdown with color previews
- [ ] Task card on the board displays assigned labels (colored chips/dots)
- [ ] Max 3 labels displayed on card, "+N more" if more
- [ ] Board filter panel has label filter option (multi-select)
- [ ] Task list view also supports filter by label
- [ ] Label colors must contrast well with the text (white or dark text depending on the background)
- [ ] Responsive design

---

## Technical Notes

### Color Picker:
```typescript
// Use one of the options:
// 1. Ant Design ColorPicker (built-in from antd 5.x)
import { ColorPicker } from 'antd';

// 2. Preset colors for quick selection
const PRESET_COLORS = [
  '#FF0000', '#FF6B00', '#FFD700', '#00FF00', '#0066FF',
  '#9933FF', '#FF1493', '#00CED1', '#808080', '#000000',
];
```

### Label Component:
```typescript
const LabelChip: React.FC<{ label: Label }> = ({ label }) => {
  const textColor = getContrastColor(label.color); // white or black
  return (
    <Tag
      color={label.color}
      style={{ color: textColor, borderRadius: '12px' }}
    >
      {label.name}
    </Tag>
  );
};

// Contrast color utility
const getContrastColor = (hexColor: string): string => {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#FFFFFF';
};
```

### Label Selector (Multi-select):
```typescript
const LabelSelector: React.FC<{
  projectId: string;
  value: string[];
  onChange: (labelIds: string[]) => void;
}> = ({ projectId, value, onChange }) => {
  const { data: labels } = useLabels(projectId);

  return (
    <Select
      mode="multiple"
      value={value}
      onChange={onChange}
      placeholder="Select labels"
      optionLabelProp="label"
    >
      {labels?.map(label => (
        <Select.Option key={label.id} value={label.id} label={label.name}>
          <Space>
            <div style={{
              width: 12, height: 12, borderRadius: '50%',
              backgroundColor: label.color, display: 'inline-block',
            }} />
            {label.name}
          </Space>
        </Select.Option>
      ))}
    </Select>
  );
};
```

### Board Task Card Labels:
```typescript
const TaskCardLabels: React.FC<{ labels: Label[] }> = ({ labels }) => {
  const visible = labels.slice(0, 3);
  const remaining = labels.length - 3;

  return (
    <Space size={4} wrap>
      {visible.map(label => (
        <Tooltip key={label.id} title={label.name}>
          <div style={{
            width: 40, height: 8, borderRadius: 4,
            backgroundColor: label.color,
          }} />
        </Tooltip>
      ))}
      {remaining > 0 && (
        <span style={{ fontSize: 11, color: '#999' }}>+{remaining}</span>
      )}
    </Space>
  );
};
```

### Filter Integration:
- Add label filter to existing filter panel (Zustand store)
- Task query params: `?labels=id1,id2,id3`
- Multi-select filter: displays chip label

---

## API Endpoints

Use APIs from TICKET-069:
- `POST /projects/:id/labels`
- `GET /projects/:id/labels`
- `PATCH /labels/:id`
- `DELETE /labels/:id`

Task filtering: `GET /projects/:id/tasks?labels=id1,id2`

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/components/label/LabelManagement.tsx` - Label CRUD page in project settings
- `frontend/src/components/label/LabelForm.tsx` - Create/edit label form
- `frontend/src/components/label/LabelChip.tsx` - Reusable label chip component
- `frontend/src/components/label/LabelSelector.tsx` - Multi-select label dropdown
- `frontend/src/components/label/TaskCardLabels.tsx` - Labels on task cards
- `frontend/src/hooks/useLabels.ts` - React Query hooks
- `frontend/src/services/label.api.ts` - API service
- `frontend/src/utils/color.ts` - Color utility functions (contrast, validation)
- `frontend/src/types/label.ts` - TypeScript types

### Edit:
- `frontend/src/pages/Settings/ProjectSettings.tsx` - Add label management tab
- `frontend/src/components/task/TaskForm.tsx` - Add LabelSelector field
- `frontend/src/components/board/TaskCard.tsx` - Add TaskCardLabels
- `frontend/src/components/board/FilterPanel.tsx` - Add label filter option

---

## Testing Requirements

### Unit Tests:
- [ ] Test LabelChip renders color and name correctly
- [ ] Test getContrastColor utility (dark/light backgrounds)
- [ ] Test LabelSelector multi-select behavior
- [ ] Test TaskCardLabels displays max 3 labels + "+N more"
- [ ] Test LabelForm validation (name required, color format)
- [ ] Test LabelManagement CRUD operations

### Integration Tests:
- [ ] Test create label -> appears in list
- [ ] Test assign labels to task -> shows on card
- [ ] Test filter by label -> correct tasks displayed
- [ ] Test delete label -> removed from all tasks
