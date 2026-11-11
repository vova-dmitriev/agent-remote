import { expect, it } from "vitest"
import { appendTranscript, pickMimeType, voiceSupported } from "../src/features/send-command/lib/voice"

it("appends recognised text to the draft with one separator", () => {
  expect(appendTranscript("", " hi ")).toBe("hi")
  expect(appendTranscript("draft", "hi")).toBe("draft hi")
  expect(appendTranscript("draft\n", "hi")).toBe("draft\nhi")
  expect(appendTranscript("draft", "  ")).toBe("draft")
})

it("records in the first container the browser supports", () => {
  expect(pickMimeType((type) => type === "audio/mp4")).toBe("audio/mp4")
  expect(pickMimeType((type) => type.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus")
  expect(pickMimeType(() => false)).toBeUndefined()
})

it("offers voice only where the page can record", () => {
  expect(voiceSupported({ navigator: {} } as unknown as Window)).toBe(false)
  expect(voiceSupported({ navigator: { mediaDevices: { getUserMedia: () => undefined } } } as unknown as Window)).toBe(false)

  expect(
    voiceSupported({ navigator: { mediaDevices: { getUserMedia: () => undefined } }, MediaRecorder: class {} } as unknown as Window),
  ).toBe(true)
})
