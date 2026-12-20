import SwiftUI

private let lime = Color(red: 0.78, green: 1, blue: 0.2)
private let amber = Color(red: 1, green: 0.76, blue: 0.47)
private let muted = Color(white: 0.56)
private let heartRed = Color(red: 1, green: 0.35, blue: 0.37)

/// The run at a glance, with the controls under it. Runs start on the iPhone, which has the GPS.
struct RunView: View {
  @EnvironmentObject private var run: RunSession

  var body: some View {
    Group {
      if run.phone.live {
        ScrollView {
          VStack(alignment: .leading, spacing: 6) {
            Stats(phone: run.phone, heart: run.heartBpm)
            if let prompt = run.phone.prompt {
              Prompt(text: prompt)
            }
            Controls(phone: run.phone)
          }
        }
      } else {
        Waiting(recording: run.recording)
      }
    }
    .background(Color.black)
  }
}

private struct Stats: View {
  let phone: PhoneRun
  let heart: Int?

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(phone.paused ? "PAUSED" : (phone.part.isEmpty ? "RUN" : phone.part.uppercased()))
        .font(.system(size: 13, weight: .heavy))
        .foregroundStyle(phone.paused ? amber : lime)
        .lineLimit(1)
      TimelineView(.periodic(from: .now, by: 1)) { context in
        Text(clock(phone.elapsed(at: context.date)))
          .font(.system(size: 34, weight: .bold, design: .rounded))
          .monospacedDigit()
          .foregroundStyle(.white)
      }
      HStack(alignment: .lastTextBaseline, spacing: 3) {
        Text(phone.distance).font(.system(size: 22, weight: .bold, design: .rounded)).monospacedDigit()
        Text(phone.distanceUnit).font(.system(size: 12, weight: .semibold)).foregroundStyle(muted)
        Spacer()
        if let heart {
          Image(systemName: "heart.fill").font(.system(size: 12)).foregroundStyle(heartRed)
          Text("\(heart)").font(.system(size: 22, weight: .bold, design: .rounded)).monospacedDigit()
        }
      }
      HStack(alignment: .lastTextBaseline, spacing: 3) {
        Text(phone.pace).font(.system(size: 17, weight: .semibold, design: .rounded)).monospacedDigit()
        Text(phone.paceUnit).font(.system(size: 11, weight: .semibold)).foregroundStyle(muted)
      }
      if !phone.next.isEmpty {
        Text(phone.next).font(.system(size: 12, weight: .medium)).foregroundStyle(muted).lineLimit(1)
      }
    }
  }

  private func clock(_ seconds: TimeInterval) -> String {
    let total = Int(seconds)
    let hours = total / 3600
    let minutes = (total % 3600) / 60
    let rest = total % 60
    return hours > 0 ? String(format: "%d:%02d:%02d", hours, minutes, rest) : String(format: "%d:%02d", minutes, rest)
  }
}

private struct Prompt: View {
  @EnvironmentObject private var run: RunSession
  let text: String

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(text).font(.system(size: 14, weight: .semibold)).foregroundStyle(.white)
      HStack {
        Button("Keep going") { run.command("keep") }.tint(lime)
        Button("Finish") { run.command("finish") }.tint(heartRed)
      }
    }
    .padding(8)
    .background(RoundedRectangle(cornerRadius: 12).fill(Color(white: 0.12)))
  }
}

private struct Controls: View {
  @EnvironmentObject private var run: RunSession
  @State private var confirmFinish = false
  let phone: PhoneRun

  var body: some View {
    VStack(spacing: 6) {
      Button(phone.paused ? "Resume" : "Pause") { run.command(phone.paused ? "resume" : "pause") }
        .tint(phone.paused ? lime : amber)
      if phone.canSkip {
        Button("Skip part") { run.command("skip") }
      }
      Button("Finish") { confirmFinish = true }
        .tint(heartRed)
    }
    .padding(.top, 4)
    .confirmationDialog("Finish run?", isPresented: $confirmFinish) {
      Button("Finish", role: .destructive) { run.command("finish") }
      Button("Keep running", role: .cancel) {}
    }
  }
}

private struct Waiting: View {
  let recording: Bool

  var body: some View {
    VStack(spacing: 8) {
      Text("F")
        .font(.system(size: 44, weight: .black, design: .rounded))
        .foregroundStyle(lime)
      Text(recording ? "Connecting to your iPhone…" : "Start a run on your iPhone")
        .font(.system(size: 15, weight: .semibold))
        .multilineTextAlignment(.center)
        .foregroundStyle(.white)
      Text("Your heart rate and controls show up here.")
        .font(.system(size: 12))
        .multilineTextAlignment(.center)
        .foregroundStyle(muted)
    }
    .padding()
  }
}
