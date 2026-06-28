# TICKET-025: Implement Project Key Generation

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-025 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Project Management |
| **Priority** | High |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-023 |

---

## Description

Implement logic to automatically generate project key from project name. Project key is used as a prefix for task keys (for example: project key "PROJ" -> task keys "PROJ-1", "PROJ-2", ...).

Rules:
- Get the first letter of each word in the project name -> uppercase (for example: "My Project" -> "MP")
- If there is only 1 word, take the first 3 characters
- Handle conflicts by appending numbers (MP -> MP1 -> MP2)
- Key format: 2-10 uppercase letters/numbers
- Allow user override with custom key

---

## Acceptance Criteria

- [x] Auto-generate key from project name: "My Project" -> "MP"
- [x] Single word: "Backend" -> "BAC"
- [x] Handle special characters: "My Awesome-Project" -> "MAP"
- [x] Handle conflicts: if "MP" already exists -> try "MP1", "MP2", ...
- [x] Custom key validated: uppercase letters and numbers only, 2-10 characters
- [x] Custom key must also be unique
- [x] Key generation is deterministic - same input gives same output (except conflict resolution)
- [x] Edge cases handled: empty words, numbers in name, unicode characters

---

## Technical Notes

### Key Generation Algorithm
```typescript
export function generateProjectKey(name: string): string {
  // 1. Split name into words
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special chars
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let key: string;

  if (words.length === 0) {
    throw new BadRequestException('Project name must contain at least one word');
  } else if (words.length === 1) {
    // Single word: take first 3 characters
    key = words[0].substring(0, 3).toUpperCase();
  } else {
    // Multiple words: take first letter of each word
    key = words.map(w => w[0]).join('').toUpperCase();
  }

  // Ensure minimum 2 characters
  if (key.length < 2) {
    key = key.padEnd(2, 'X');
  }

  // Truncate to max 10 characters
  return key.substring(0, 10);
}
```

### Conflict Resolution
```typescript
async ensureUniqueKey(baseKey: string): Promise<string> {
  let key = baseKey;
  let counter = 0;
  
  while (true) {
    const existing = await this.projectsRepository.findOne({ where: { key } });
    if (!existing) return key;
    
    counter++;
    key = `${baseKey}${counter}`;
    
    // Safety: prevent infinite loop
    if (counter > 99) {
      throw new ConflictException('Unable to generate unique project key');
    }
  }
}
```

### Key Validation
```typescript
export function isValidProjectKey(key: string): boolean {
  return /^[A-Z0-9]{2,10}$/.test(key);
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/projects/utils/project-key.util.ts` |
| Create | `backend/src/modules/projects/utils/project-key.util.spec.ts` |

---

## Testing Requirements

- [x] Unit test: "My Project" -> "MP"
- [x] Unit test: "Backend" -> "BAC"
- [x] Unit test: "A" -> "AX" (padded to minimum 2)
- [x] Unit test: "My Awesome Project" -> "MAP"
- [x] Unit test: "my-project" -> "MP" (handle hyphens)
- [ ] Unit test: "A Very Long Project Name With Many Words" -> "AVLPNWM" (truncated to 10 max)
- [ ] Unit test: conflict resolution - "MP" exists -> returns "MP1"
- [x] Unit test: custom key validation - "AB" valid, "ab" invalid, "A" invalid (too short)
- [x] Unit test: empty name -> throw error
- [x] Unit test: name with only special chars -> throw error
