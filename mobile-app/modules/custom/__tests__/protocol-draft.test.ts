import { serializeProtocolDraft, type ProtocolDraft } from "../protocol-draft";

const draft: ProtocolDraft = {
  name: "Fauna",
  theme: "Aves",
  description: "",
  collectionInstructions: "",
  sections: [
    { id: "s1", title: "Registro", fields: [{ key: "especie", type: "text", label: "Espécie" }] },
  ],
};

describe("serializeProtocolDraft", () => {
  it("ignores the order of the keys", () => {
    const reordered: ProtocolDraft = {
      ...draft,
      sections: [
        { fields: [{ label: "Espécie", type: "text", key: "especie" }], title: "Registro", id: "s1" },
      ],
    };

    expect(serializeProtocolDraft(reordered)).toBe(serializeProtocolDraft(draft));
  });

  it("treats an empty text and an unchecked flag as absent", () => {
    const touched: ProtocolDraft = {
      ...draft,
      sections: [
        {
          ...draft.sections[0],
          description: "",
          fields: [{ ...draft.sections[0].fields[0], required: false, description: undefined }],
        },
      ],
    };

    expect(serializeProtocolDraft(touched)).toBe(serializeProtocolDraft(draft));
  });

  it("sees a change of text, of a flag and of a limit of zero", () => {
    const original = serializeProtocolDraft(draft);
    const field = draft.sections[0].fields[0];
    const withField = (changed: typeof field): ProtocolDraft => ({
      ...draft,
      sections: [{ ...draft.sections[0], fields: [changed] }],
    });

    expect(serializeProtocolDraft({ ...draft, name: "Flora" })).not.toBe(original);
    expect(serializeProtocolDraft(withField({ ...field, required: true }))).not.toBe(original);
    expect(serializeProtocolDraft(withField({ ...field, min: 0 }))).not.toBe(original);
  });

  it("sees a change in the order of the fields", () => {
    const first = draft.sections[0].fields[0];
    const second = { key: "local", type: "text" as const, label: "Local" };
    const withFields = (fields: typeof draft.sections[0]["fields"]): ProtocolDraft => ({
      ...draft,
      sections: [{ ...draft.sections[0], fields }],
    });

    expect(serializeProtocolDraft(withFields([first, second]))).not.toBe(
      serializeProtocolDraft(withFields([second, first])),
    );
  });
});
