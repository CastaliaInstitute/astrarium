// Render the 466 px Nautilus orbital itinerary to an RGB24 pipe.
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <future>
#include <iostream>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

namespace {
constexpr int side = 466, labelHeight = 110, labelTop = 308;
constexpr int stopFrames = 48, travelFrames = 12;
constexpr double pi = 3.14159265358979323846;
constexpr size_t frameBytes = side * side * 3;
using Bytes = std::vector<unsigned char>;
struct Vector { double x, y, z; };
struct Stop { std::string id; double lat, lon; int detail; };

Vector location(double latitude, double longitude) {
    const double lat = latitude * pi / 180, lon = longitude * pi / 180;
    return {cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)};
}

Vector interpolate(Vector a, Vector b, double t) {
    const double dot = std::clamp(a.x*b.x + a.y*b.y + a.z*b.z, -1.0, 1.0);
    if (dot > .999999) return b;
    if (dot < -.999999) {
        Vector axis = std::abs(a.y) > .9 ? Vector{0, 0, 1} : Vector{0, 1, 0};
        const double projection = a.x*axis.x + a.y*axis.y + a.z*axis.z;
        axis = {axis.x - a.x*projection, axis.y - a.y*projection, axis.z - a.z*projection};
        const double length = std::sqrt(axis.x*axis.x + axis.y*axis.y + axis.z*axis.z);
        return {a.x*cos(pi*t) + axis.x/length*sin(pi*t), a.y*cos(pi*t) + axis.y/length*sin(pi*t),
                a.z*cos(pi*t) + axis.z/length*sin(pi*t)};
    }
    const double angle = acos(dot);
    const double p = sin((1-t)*angle)/sin(angle), q = sin(t*angle)/sin(angle);
    return {p*a.x + q*b.x, p*a.y + q*b.y, p*a.z + q*b.z};
}

// The polynomial keeps the map projection inexpensive at video frame rates.
float fastAngle(float y, float x) {
    const float ax = std::abs(x), ay = std::abs(y);
    const float t = std::min(ax, ay) / std::max(1e-15f, std::max(ax, ay));
    const float tt = t*t;
    float angle = ((((-.0117212f*tt + .0526533f)*tt - .1164329f)*tt + .1935435f)*tt - .3326235f)*tt*t
                  + .9999773f*t;
    if (ay > ax) angle = float(pi / 2) - angle;
    if (x < 0) angle = float(pi) - angle;
    return std::copysign(angle, y);
}

Bytes read(const std::filesystem::path& file, size_t size) {
    std::ifstream source(file, std::ios::binary);
    Bytes bytes(size);
    if (!source.read(reinterpret_cast<char*>(bytes.data()), size)) {
        throw std::runtime_error("Missing or truncated input: " + file.string());
    }
    return bytes;
}

void blend(unsigned char* rgb, const unsigned char* rgba, size_t pixels) {
    for (size_t i = 0; i < pixels; ++i, rgb += 3, rgba += 4) {
        unsigned a = rgba[3];
        if (!a) continue;
        for (int c = 0; c < 3; ++c) rgb[c] = (rgb[c]*(255-a) + rgba[c]*a + 127)/255;
    }
}

Bytes background() {
    Bytes sky(frameBytes);
    for (int y = 0; y < side; ++y)
        for (int x = 0; x < side; ++x) {
            const double d = std::hypot(x - 233, y - 200);
            const double glow = exp(-d * d / 56000);
            unsigned char* pixel = &sky[3*(y*side+x)];
            pixel[0] = 4 + 5*glow; pixel[1] = 9 + 13*glow; pixel[2] = 18 + 23*glow;
            unsigned seed = unsigned(x+1)*374761393u + unsigned(y+3)*668265263u;
            seed = (seed ^ (seed >> 13)) * 1274126177u;
            if ((seed >> 21) == 0) for (int c = 0; c < 3; c++) pixel[c] += 25 + (seed & 47);
        }
    return sky;
}

class Renderer {
    Bytes sky_ = background();
    Bytes earth_;
    int width_, height_;
public:
    Renderer(Bytes earth, int width, int height) : earth_(std::move(earth)), width_(width), height_(height) {}

    Bytes orbital(Vector look, float radius, float marker, bool dark = false) const {
        Bytes out = sky_;
        const float lat = asin(std::clamp(look.y, -1.0, 1.0));
        const float lon = atan2(look.z, look.x);
        const float sl = sin(lat), cl = cos(lat), so = sin(lon), co = cos(lon);
        const float luminosity = dark ? .35f : 1.0f;
        constexpr float cx = 232.5f, cy = 201.5f;
        const float r2 = radius*radius;
        for (int y = std::max(0, int(cy-radius-2)); y < std::min(side, int(cy+radius+3)); ++y) {
            const float ny = (cy-y)/radius;
            const float square = ny*ny;
            const float half = radius * sqrtf(std::max(0.0f, 1-square));
            for (int x = std::max(0, int(cx-half)); x < std::min(side, int(cx+half)+1); ++x) {
                const float nx = (x-cx)/radius;
                const float z2 = 1-nx*nx-square;
                if (z2 <= 0) continue;
                const float z = sqrtf(z2);
                const float latY = ny*cl+z*sl, forward = z*cl-ny*sl;
                const float worldX = forward*co-nx*so, worldZ = forward*so+nx*co;
                const float az = fastAngle(worldZ, worldX);
                const float alt = fastAngle(latY, sqrtf(std::max(0.0f, 1-latY*latY)));
                const int u = std::clamp(int((az * float(.5/pi) + .5f)*width_), 0, width_-1);
                const int v = std::clamp(int((.5f - alt * float(1/pi))*height_), 0, height_-1);
                const unsigned char* source = &earth_[3*(v*width_+u)];
                unsigned char* pixel = &out[3*(y*side+x)];
                const float light = luminosity * (.53f + .49f*std::max(0.0f, .3f - .40f*nx + .28f*ny + .43f*z));
                const float limb = (1-z)*(1-z)*(1-z);
                const float edge = std::min(1.0f, (r2-(x-cx)*(x-cx)-(y-cy)*(y-cy))/(2*radius));
                for (int c = 0; c < 3; ++c) {
                    const float color = std::min(255.0f, source[c]*light + luminosity*limb*(c == 2 ? 106 : 48));
                    pixel[c] = static_cast<unsigned char>(pixel[c]*(1-edge) + color*edge);
                }
            }
        }
        if (marker >= 0) {
            const float ring = 9+9*marker;
            for (int y = 183; y < 222; ++y)
                for (int x = 213; x < 252; ++x) {
                    const float d = hypotf(x-cx, y-cy);
                    const float opacity = d < 3.4f ? 1.0f :
                        std::max(0.0f, 1.0f-std::abs(d-ring))*(.82f-.45f*marker);
                    unsigned char* p = &out[3*(y*side+x)];
                    for (int c = 0; c < 3; ++c) {
                        const int gold[] = {255, 199, 113};
                        p[c] = p[c]*(1-opacity)+gold[c]*opacity;
                    }
                }
        }
        return out;
    }
};

void emit(const Bytes& frame) {
    if (std::fwrite(frame.data(), 1, frame.size(), stdout) != frame.size()) {
        throw std::runtime_error("Video pipe closed");
    }
}
}

int main(int argc, char** argv) {
    try {
        if (argc < 2 || argc > 3) throw std::runtime_error("Usage: renderer work-directory [test-stop-count]");
        const std::filesystem::path work(argv[1]);
        std::ifstream dimensions(work/"earth.txt"), itinerary(work/"stops.txt");
        int width, height;
        if (!(dimensions >> width >> height) || width < 1 || height < 1) throw std::runtime_error("Invalid texture dimensions");
        Renderer renderer(read(work/"earth.rgb", size_t(width)*height*3), width, height);
        std::vector<Stop> stops;
        Stop stop;
        while (itinerary >> stop.id >> stop.lat >> stop.lon >> stop.detail) stops.push_back(stop);
        if (stops.empty()) throw std::runtime_error("No itinerary stops");
        size_t count = argc == 3 ? std::min(stops.size(), size_t(std::stoul(argv[2]))) : stops.size();
        const Bytes labels = read(work/"labels.rgba", count*side*labelHeight*4);
        const Bytes intro = read(work/"intro.rgba", side*side*4), end = read(work/"end.rgba", side*side*4);
        auto title = [&](const Bytes& overlay, int frames, const Stop& target) {
            for (int i = 0; i < frames; ++i) {
                auto image = renderer.orbital(location(target.lat, target.lon + (i-frames/2)*.16), 150, -1, true);
                blend(image.data(), overlay.data(), side*side);
                emit(image);
            }
        };
        title(intro, 144, stops.front());
        auto renderStop = [&](size_t index) {
            const Stop& current = stops[index];
            const Stop& prev = stops[index == 0 ? 0 : index-1];
            const auto a = location(prev.lat, prev.lon), b = location(current.lat, current.lon);
            Bytes frames;
            frames.reserve((stopFrames+current.detail)*frameBytes);
            const unsigned char* card = labels.data() + index*side*labelHeight*4;
            auto append = [&](Bytes& frame) {
                frames.insert(frames.end(), frame.begin(), frame.end());
            };
            for (int k = 0; k < stopFrames; ++k) {
                float p = float(k)/travelFrames;
                const bool arrival = k >= travelFrames;
                const float eased = p*p*(3-2*p);
                const float radius = arrival ? 192+42*float(k-travelFrames)/(stopFrames-travelFrames-1)
                    : 234-101*sin(float(pi)*p)-42*p;
                auto frame = renderer.orbital(arrival ? b : interpolate(a,b,eased), radius,
                                              arrival ? float(k-travelFrames)/(stopFrames-travelFrames) : -1);
                if (arrival) blend(frame.data()+labelTop*side*3, card, side*labelHeight);
                append(frame);
            }
            if (current.detail) {
                const auto shot = work/(current.id+".rgb");
                const auto expected = current.detail*frameBytes;
                for (int attempt = 0; attempt < 180; ++attempt) {
                    std::error_code error;
                    if (std::filesystem::file_size(shot, error) == expected) break;
                    std::this_thread::sleep_for(std::chrono::seconds(2));
                }
                Bytes shots = read(shot, expected);
                const Bytes detailLabel = read(work/(current.id+".rgba"), side*labelHeight*4);
                for (int k = 0; k < current.detail; ++k)
                    blend(shots.data()+k*frameBytes+labelTop*side*3, detailLabel.data(), side*labelHeight);
                append(shots);
            }
            return frames;
        };
        constexpr size_t workers = 6;
        std::array<std::future<Bytes>, workers> queue;
        for (size_t i = 0; i < std::min(count, workers); ++i)
            queue[i] = std::async(std::launch::async, renderStop, i);
        for (size_t i = 0; i < count; ++i) {
            auto& slot = queue[i%workers];
            auto rendered = slot.get();
            if (i+workers < count) slot = std::async(std::launch::async, renderStop, i+workers);
            emit(rendered);
            if ((i+1)%50 == 0 || i+1 == count) std::cerr << i+1 << " / " << count << " stops\n";
        }
        title(end, 120, stops[count-1]);
        return 0;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
