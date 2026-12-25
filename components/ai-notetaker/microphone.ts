export async function requestMicrophone(constraints: MediaStreamConstraints) {
  let expired = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const request = navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
    if (expired) stream.getTracks().forEach((track) => track.stop())
    return stream
  })
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          expired = true
          reject(
            new Error("Microphone permission timed out. Allow access in your browser or upload a recording."),
          )
        }, 15000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
