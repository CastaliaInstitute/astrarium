#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <limits>
#include <numeric>
#include <random>
#include <string>
#include <vector>

namespace {
constexpr double radians = 3.14159265358979323846 / 180;
constexpr double earthRadius = 6371.0088;

struct Stop {
    std::string id;
    double lat, lon;
};

class Distances {
    std::vector<double> matrix;
    std::size_t size;
public:
    explicit Distances(const std::vector<Stop>& stops)
        : matrix(stops.size() * stops.size()), size(stops.size()) {
        for (std::size_t i = 0; i < size; ++i) {
            for (std::size_t j = 0; j < i; ++j) {
                const auto& a = stops[i];
                const auto& b = stops[j];
                const double s = std::sin((b.lat - a.lat) * radians / 2);
                const double t = std::sin((b.lon - a.lon) * radians / 2);
                const double h = s*s + std::cos(a.lat*radians) * std::cos(b.lat*radians) * t*t;
                matrix[i*size+j] = matrix[j*size+i] = 2 * earthRadius * std::asin(std::sqrt(std::clamp(h, 0., 1.)));
            }
        }
    }

    double operator()(int a, int b) const { return a < 0 || b < 0 ? 0 : matrix[a*size+b]; }
};

double routeLength(const std::vector<int>& route, const Distances& distance) {
    double length = 0;
    for (std::size_t i = 1; i < route.size(); ++i) length += distance(route[i-1], route[i]);
    return length;
}

double spanningTreeBound(int n, const Distances& distance) {
    std::vector<double> edge(n, std::numeric_limits<double>::infinity());
    std::vector<bool> used(n);
    edge[0] = 0;
    double total = 0;
    for (int i = 0; i < n; ++i) {
        int next = -1;
        for (int j = 0; j < n; ++j) if (!used[j] && (next == -1 || edge[j] < edge[next])) next = j;
        used[next] = true;
        total += edge[next];
        for (int j = 0; j < n; ++j) if (!used[j]) edge[j] = std::min(edge[j], distance(next, j));
    }
    return total;
}

std::vector<int> nearest(int n, const Distances& distance, std::mt19937& random, int randomness) {
    std::vector<int> route{0};
    std::vector<int> remaining(n-1);
    std::iota(remaining.begin(), remaining.end(), 1);
    while (!remaining.empty()) {
        const int current = route.back();
        const auto closer = [&](int a, int b) { return distance(current, a) < distance(current, b); };
        const int count = std::min<int>(randomness, remaining.size());
        std::partial_sort(remaining.begin(), remaining.begin()+count, remaining.end(), closer);
        const int selected = std::uniform_int_distribution<int>(0, count-1)(random);
        route.push_back(remaining[selected]);
        remaining.erase(remaining.begin()+selected);
    }
    return route;
}

void improve(std::vector<int>& route, const Distances& distance) {
    const int n = route.size();
    while (true) {
        double best = -.00001;
        int from = -1, to = -1;
        for (int i = 1; i < n-1; ++i) {
            const int a = route[i-1], b = route[i];
            const double first = distance(a, b);
            for (int j = i+1; j < n; ++j) {
                const int c = route[j], d = j+1 < n ? route[j+1] : -1;
                const double change = distance(a,c) + distance(b,d) - first - distance(c,d);
                if (change < best) { best = change; from = i; to = j; }
            }
        }
        if (from != -1) {
            std::reverse(route.begin()+from, route.begin()+to+1);
            continue;
        }
        for (int i = 1; i < n; ++i) {
            const int a = route[i-1], b = route[i], c = i+1 < n ? route[i+1] : -1;
            const double remove = distance(a,c) - distance(a,b) - distance(b,c);
            for (int j = 0; j < n; ++j) {
                if (j == i || j+1 == i) continue;
                const int d = route[j], e = j+1 < n ? route[j+1] : -1;
                const double change = remove + distance(d,b) + distance(b,e) - distance(d,e);
                if (change < best) { best = change; from = i; to = j; }
            }
        }
        if (from == -1) return;
        const int stop = route[from];
        route.erase(route.begin()+from);
        route.insert(route.begin()+to+(to < from ? 1 : 0), stop);
    }
}
}

int main() {
    std::vector<Stop> stops;
    for (Stop stop; std::cin >> stop.id >> stop.lat >> stop.lon;) stops.push_back(stop);
    if (stops.size() < 2 || stops.front().id != "home") return 1;
    const int n = stops.size();
    Distances distance(stops);
    std::vector<int> original(n);
    std::iota(original.begin(), original.end(), 0);
    auto best = original;
    double length = routeLength(best, distance);
    std::mt19937 random(412018);
    for (int trial = 0; trial < 36; ++trial) {
        auto candidate = trial < 12 ? nearest(n, distance, random, 1 + trial%4) : best;
        if (trial >= 12 && n > 10) {
            std::uniform_int_distribution<int> choose(1, n-1);
            for (int shift = 0; shift < 5; ++shift) {
                const auto [a, b] = std::minmax({choose(random), choose(random)});
                std::reverse(candidate.begin()+a, candidate.begin()+b+1);
            }
        }
        improve(candidate, distance);
        const double candidateLength = routeLength(candidate, distance);
        if (candidateLength < length) {
            best.swap(candidate);
            length = candidateLength;
            std::cerr << "Trial " << trial << ": " << length << " km\n";
        }
    }
    std::cout << "{\"distanceKm\":" << std::llround(length)
              << ",\"chronologicalKm\":" << std::llround(routeLength(original,distance))
              << ",\"lowerBoundKm\":" << std::llround(spanningTreeBound(n,distance))
              << ",\"siteOrder\":[";
    for (int i = 1; i < n; ++i) std::cout << (i == 1 ? "" : ",") << '"' << stops[best[i]].id << '"';
    std::cout << "]}\n";
}
