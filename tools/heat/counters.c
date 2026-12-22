// Prints the energy counters of an Apple chip as JSON: the whole GPU and CPU, and the listed processes.
// All counters only grow, so the caller subtracts two outputs. macOS gives them without administrator rights.
// clang -O2 -framework CoreFoundation -lIOReport counters.c -o counters
#include <CoreFoundation/CoreFoundation.h>
#include <libproc.h>
#include <mach/mach_time.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <time.h>

// Apple publishes no header for this library.
typedef struct Subscription *SubscriptionRef;
CFMutableDictionaryRef IOReportCopyChannelsInGroup(CFStringRef, CFStringRef, uint64_t, uint64_t, uint64_t);
SubscriptionRef IOReportCreateSubscription(void *, CFMutableDictionaryRef, CFMutableDictionaryRef *, uint64_t, CFTypeRef);
CFDictionaryRef IOReportCreateSamples(SubscriptionRef, CFMutableDictionaryRef, CFTypeRef);
CFStringRef IOReportChannelGetChannelName(CFDictionaryRef);
CFStringRef IOReportChannelGetUnitLabel(CFDictionaryRef);
int64_t IOReportSimpleGetIntegerValue(CFDictionaryRef, int32_t *);

// The last three are the memory and its controllers.
static const char *CHANNELS[] = {"GPU Energy", "CPU Energy", "DRAM", "DCS", "AMCC"};

static void text(CFStringRef from, char *to, size_t size) {
  to[0] = 0;
  if (from) CFStringGetCString(from, to, size, kCFStringEncodingUTF8);
}

static CFArrayRef sample(CFStringRef group) {
  CFMutableDictionaryRef channels = IOReportCopyChannelsInGroup(group, NULL, 0, 0, 0), subscribed = NULL;
  if (!channels) return NULL;
  SubscriptionRef subscription = IOReportCreateSubscription(NULL, channels, &subscribed, 0, NULL);
  if (!subscription) return NULL;
  CFDictionaryRef values = IOReportCreateSamples(subscription, subscribed, NULL);
  return values ? CFDictionaryGetValue(values, CFSTR("IOReportChannels")) : NULL;
}

int main(int count, char **pids) {
  printf("{\"seconds\":%.6f", clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW) / 1e9);
  char name[128], unit[32];
  CFArrayRef energy = sample(CFSTR("Energy Model"));
  for (CFIndex i = 0; energy && i < CFArrayGetCount(energy); i++) {
    CFDictionaryRef channel = CFArrayGetValueAtIndex(energy, i);
    text(IOReportChannelGetChannelName(channel), name, sizeof name);
    text(IOReportChannelGetUnitLabel(channel), unit, sizeof unit);
    int wanted = 0;
    for (int k = 0; k < 5; k++) wanted |= !strcmp(name, CHANNELS[k]);
    if (!wanted) continue;
    double joules = IOReportSimpleGetIntegerValue(channel, NULL) * (unit[0] == 'n' ? 1e-9 : unit[0] == 'u' ? 1e-6 : 1e-3);
    printf(",\"%s\":%.6f", name, joules);
  }
  mach_timebase_info_data_t base;
  mach_timebase_info(&base);
  printf(",\"processes\":{");
  int printed = 0;
  for (int i = 1; i < count; i++) {
    struct rusage_info_v6 use;
    int pid = atoi(pids[i]);
    if (proc_pid_rusage(pid, RUSAGE_INFO_V6, (rusage_info_t *)&use)) continue;
    double seconds = (double)(use.ri_user_time + use.ri_system_time) * base.numer / base.denom / 1e9;
    printf("%s\"%d\":{\"cpuSeconds\":%.6f,\"cpuJoules\":%.6f}", printed++ ? "," : "", pid, seconds, use.ri_energy_nj / 1e9);
  }
  printf("}}\n");
  return 0;
}
