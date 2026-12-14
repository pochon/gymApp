# Paquete Gym App — OpenCode y Claude Code

Este paquete contiene:
- `PROMPT_MAESTRO_GYM_APP.md`: prompt completo para iniciar o continuar el desarrollo.
- `skills/gym-app-builder/SKILL.md`: skill reutilizable para OpenCode y Claude Code.

## Instalación en OpenCode

Copiá la carpeta `skills/gym-app-builder` dentro del proyecto:

```text
tu-proyecto/
└── .opencode/
    └── skills/
        └── gym-app-builder/
            └── SKILL.md
```

OpenCode también puede usar skills globales, según tu configuración:

```text
~/.config/opencode/skills/gym-app-builder/SKILL.md
```

Luego abrí OpenCode y pedile, por ejemplo:

> Usá la skill gym-app-builder. Inspeccioná el proyecto y aplicá el PROMPT_MAESTRO_GYM_APP.md por etapas.

## Instalación en Claude Code

Copiá la misma carpeta dentro del proyecto:

```text
tu-proyecto/
└── .claude/
    └── skills/
        └── gym-app-builder/
            └── SKILL.md
```

También podés instalarla para el usuario en:

```text
~/.claude/skills/gym-app-builder/SKILL.md
```

Luego iniciá Claude Code y pedile:

> Usá la skill gym-app-builder. Leé PROMPT_MAESTRO_GYM_APP.md y continuá el desarrollo por etapas.

## Uso del prompt

Copiá `PROMPT_MAESTRO_GYM_APP.md` en la raíz del proyecto y pasáselo al agente como instrucción inicial. La skill queda disponible para futuras tareas relacionadas con Gym App.

## Importante
El `agent.md` mencionado en el prompt describe Catálogo Social y contiene un endpoint externo. No reutilizar ese endpoint ni modificar su planilla. Gym App debe tener su propio Apps Script y Google Spreadsheet.
