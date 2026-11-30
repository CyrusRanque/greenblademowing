<script setup>
import { reactive, ref, computed, watch } from 'vue'
import { X, CheckCircle2, Upload, Image as ImageIcon } from 'lucide-vue-next'
import { businessInfo } from '../data/siteData'

const WEB3FORMS_KEY = '3ffd5729-5968-4406-888c-578d699004fe'
const IMGBB_API_KEY = '72c4955f1d04d1bae18a6c3e1553aad6'

const props = defineProps({
  open: Boolean,
  propertyType: String,
  selectedServices: Array,
})

const handlePhoneInput = (e) => {
  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 15)
  form.phone = digitsOnly
  e.target.value = digitsOnly
}

const emit = defineEmits(['close', 'removeService', 'clearServices'])

const submitted = ref(false)
const sending = ref(false)
const errorMsg = ref('')
const submittedName = ref('')
const submittedCity = ref('')

const areaFile = ref(null)
const areaPreviewUrl = ref('')
const fileInputRef = ref(null)

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  streetAddress: '',
  city: '',
  phone: '',
  notes: '',
  agreeSms: true,
})

const fileSizeText = computed(() => {
  if (!areaFile.value) return ''
  const kb = areaFile.value.size / 1024
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      submitted.value = false
      errorMsg.value = ''
    }
  }
)

// Automatically compress large smartphone photos so they upload fast & reliably
const compressImage = (file) =>
  new Promise((resolve) => {
    if (file.size <= 1.5 * 1024 * 1024) {
      resolve(file)
      return
    }
    const img = new Image()
    const objUrl = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(objUrl)
      const maxDim = 1600
      let { width, height } = img
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width)
          width = maxDim
        } else {
          width = Math.round((width * maxDim) / height)
          height = maxDim
        }
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file)
            return
          }
          const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg'
          resolve(new File([blob], cleanName, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.85
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(objUrl)
      resolve(file)
    }
    img.src = objUrl
  })

const handleFileChange = async (e) => {
  const file = e.target.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    errorMsg.value = 'Please select an image file (JPG, PNG, or WebP).'
    return
  }
  if (file.size > 25 * 1024 * 1024) {
    errorMsg.value = 'Image must be smaller than 25 MB.'
    return
  }

  errorMsg.value = ''
  const readyFile = await compressImage(file)
  if (areaPreviewUrl.value) URL.revokeObjectURL(areaPreviewUrl.value)
  areaFile.value = readyFile
  areaPreviewUrl.value = URL.createObjectURL(readyFile)
}

const removeAreaImage = () => {
  if (areaPreviewUrl.value) URL.revokeObjectURL(areaPreviewUrl.value)
  areaFile.value = null
  areaPreviewUrl.value = ''
  if (fileInputRef.value) fileInputRef.value.value = ''
}

const uploadAreaImage = async (file) => {
  const body = new FormData()
  body.append('image', file)

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
    method: 'POST',
    body,
  })
  const imgData = await res.json()
  if (!res.ok || !imgData.success) {
    throw new Error('Could not upload Area of Work image. Please try another photo.')
  }
  return imgData.data.url
}

const handleSubmit = async () => {
  if (sending.value) return
  sending.value = true
  errorMsg.value = ''

  try {
    let areaPhotoUrl = 'No photo attached'
    if (areaFile.value) {
      areaPhotoUrl = await uploadAreaImage(areaFile.value)
    }

    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `New Green Blade Quote: ${form.firstName} ${form.lastName} (${form.city})`,
        from_name: 'Green Blade Mowing Website',
        replyto: form.email,
        'Property Type': props.propertyType,
        'Requested Services':
          props.selectedServices?.length > 0
            ? props.selectedServices.join(', ')
            : 'General Quote Inquiry',
        'First Name': form.firstName,
        'Last Name': form.lastName,
        Email: form.email,
        Phone: form.phone,
        'Street Address': form.streetAddress,
        'City / Suburb': form.city,
        'Property Notes': form.notes || 'None provided',
        'Area of Work Photo': areaPhotoUrl,
        'SMS Consent': form.agreeSms ? 'Agreed to receive texts' : 'No',
      }),
    })

    const data = await response.json()
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Could not send quote request.')
    }

    submittedName.value = form.firstName
    submittedCity.value = form.city
    submitted.value = true

    form.firstName = ''
    form.lastName = ''
    form.email = ''
    form.streetAddress = ''
    form.city = ''
    form.phone = ''
    form.notes = ''
    removeAreaImage()

    emit('clearServices')
  } catch (err) {
    errorMsg.value = `${err.message} Please call ${businessInfo.phone} or email ${businessInfo.email}.`
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <!-- Backdrop -->
  <div
    class="fixed inset-0 z-70 bg-[#050807]/60 backdrop-blur-xs transition-opacity duration-300"
    :class="open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'"
    @click="emit('close')"
  />

  <!-- Slide-Over Drawer -->
  <aside
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawer-title"
    class="fixed inset-y-0 right-0 z-80 flex w-full max-w-[440px] flex-col border-l transition-transform duration-300"
    style="
      background: var(--surface);
      border-color: var(--border);
      transition-timing-function: var(--ease-drawer);
    "
    :class="open ? 'translate-x-0' : 'translate-x-full'"
  >
    <!-- Header -->
    <div
      class="flex items-center justify-between border-b px-6 py-5"
      style="border-color: var(--border)"
    >
      <div>
        <h2 id="drawer-title" class="text-xl font-bold tracking-tight">
          Free Itemised Quote
        </h2>
        <p class="text-xs" style="color: var(--text-secondary)">
          {{ propertyType }} &bull; {{ businessInfo.phone }}
        </p>
      </div>
      <button
        type="button"
        aria-label="Close quote drawer"
        @click="emit('close')"
        class="flex h-10 w-10 items-center justify-center rounded-full border transition hover:opacity-80"
        style="border-color: var(--border)"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <!-- Body -->
    <div class="flex-1 overflow-y-auto px-6 py-5">
      <!-- Confirmation State -->
      <div v-if="submitted" class="flex h-full flex-col items-center justify-center py-10 text-center">
        <div
          class="flex h-14 w-14 items-center justify-center rounded-full"
          style="background: var(--accent); color: var(--accent-text)"
        >
          <CheckCircle2 class="h-7 w-7" />
        </div>
        <h3 class="mt-4 text-2xl font-bold">Estimate Requested</h3>
        <p class="mt-2 max-w-xs text-sm" style="color: var(--text-secondary)">
          Thanks, {{ submittedName }}! Green Blade Mowing Solutions has received your request for
          {{ submittedCity || 'Southeast Melbourne' }} and will confirm your schedule shortly.
        </p>
        <button
          type="button"
          @click="emit('close')"
          class="mt-6 rounded-full px-7 py-3 text-sm font-medium transition active:scale-97"
          style="background: var(--accent); color: var(--accent-text)"
        >
          Done
        </button>
      </div>

      <!-- Form -->
      <form v-else id="quote-drawer-form" @submit.prevent="handleSubmit" class="space-y-4">
        <!-- Selected Services Chips -->
        <div
          v-if="selectedServices.length > 0"
          class="rounded-[12px] border p-3.5"
          style="background: var(--bg); border-color: var(--border)"
        >
          <p class="text-xs font-medium uppercase tracking-wider" style="color: var(--text-secondary)">
            Selected Services ({{ selectedServices.length }})
          </p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span
              v-for="srv in selectedServices"
              :key="srv"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              style="background: var(--surface-elevated)"
            >
              {{ srv }}
              <button
                type="button"
                @click="emit('removeService', srv)"
                class="opacity-60 hover:opacity-100"
                aria-label="Remove service"
              >
                &times;
              </button>
            </span>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-medium" style="color: var(--text-secondary)">First Name *</label>
            <input
              v-model="form.firstName"
              type="text"
              required
              placeholder="First Name"
              class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
              style="background: var(--bg); border-color: var(--border)"
            />
          </div>
          <div>
            <label class="text-xs font-medium" style="color: var(--text-secondary)">Last Name *</label>
            <input
              v-model="form.lastName"
              type="text"
              required
              placeholder="Last Name"
              class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
              style="background: var(--bg); border-color: var(--border)"
            />
          </div>
        </div>

        <div>
          <label class="text-xs font-medium" style="color: var(--text-secondary)">Email *</label>
          <input
            v-model="form.email"
            type="email"
            required
            placeholder="you@example.com"
            class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
            style="background: var(--bg); border-color: var(--border)"
          />
        </div>

        <div>
          <label class="text-xs font-medium" style="color: var(--text-secondary)">Street Address *</label>
          <input
            v-model="form.streetAddress"
            type="text"
            required
            placeholder="Street Address"
            class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
            style="background: var(--bg); border-color: var(--border)"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-medium" style="color: var(--text-secondary)">City / Suburb *</label>
            <input
              v-model="form.city"
              type="text"
              required
              placeholder="e.g. Cranbourne"
              class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
              style="background: var(--bg); border-color: var(--border)"
            />
          </div>
         <div>
            <label class="text-xs font-medium" style="color: var(--text-secondary)">Phone *</label>
            <input
              :value="form.phone"
              @input="handlePhoneInput"
              type="tel"
              inputmode="numeric"
              pattern="[0-9]{8,15}"
              minlength="8"
              maxlength="15"
              required
              title="Please enter numbers only (8 to 15 digits)"
              :placeholder="businessInfo.phone"
              class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
              style="background: var(--bg); border-color: var(--border)"
            />
          </div>
        </div>

        <div>
          <label class="text-xs font-medium" style="color: var(--text-secondary)">Property Size</label>
          <textarea
            v-model="form.notes"
            rows="2"
            placeholder="Lawn size, hedge height, access details..."
            class="mt-1 w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none"
            style="background: var(--bg); border-color: var(--border)"
          ></textarea>
        </div>

        <!-- Area of Work Image Upload -->
        <div>
          <label class="text-xs font-medium" style="color: var(--text-secondary)">
            Area of Work (Optional Photo)
          </label>
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleFileChange"
          />

          <button
            v-if="!areaPreviewUrl"
            type="button"
            @click="fileInputRef?.click()"
            class="mt-1 flex w-full flex-col items-center justify-center gap-1.5 rounded-[12px] border border-dashed px-4 py-4 text-center transition hover:opacity-85"
            style="background: var(--bg); border-color: var(--border-strong)"
          >
            <Upload class="h-5 w-5" style="color: var(--accent)" />
            <span class="text-xs font-medium">Upload a photo of your yard or garden area</span>
            <span class="text-[11px]" style="color: var(--text-secondary)">JPG, PNG or WebP (max 25 MB)</span>
          </button>

          <!-- Clear Attached Confirmation Card -->
          <div
            v-else
            class="mt-1 overflow-hidden rounded-[12px] border-2"
            style="background: var(--bg); border-color: var(--accent)"
          >
            <div class="relative">
              <img
                :src="areaPreviewUrl"
                alt="Area of work preview"
                class="h-36 w-full object-cover"
              />
              <span
                class="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold shadow-md"
                style="background: var(--accent); color: var(--accent-text)"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                Photo Attached &amp; Ready ({{ fileSizeText }})
              </span>
            </div>
            <div class="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
              <div class="flex items-center gap-1.5 truncate">
                <ImageIcon class="h-3.5 w-3.5 shrink-0" style="color: var(--accent)" />
                <span class="truncate font-medium">{{ areaFile?.name }}</span>
              </div>
              <div class="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  @click="fileInputRef?.click()"
                  class="font-semibold opacity-80 hover:underline"
                >
                  Change
                </button>
                <button
                  type="button"
                  @click="removeAreaImage"
                  class="font-semibold text-[#f2c12e] hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>

        <label class="flex items-start gap-2.5 text-xs leading-relaxed" style="color: var(--text-secondary)">
          <input v-model="form.agreeSms" type="checkbox" required class="mt-0.5 accent-[#f2c12e]" />
          <span>
            By Submitting Your Phone Number, You Agree To "Start" Receiving Texts From Green Blade Mowing.
          </span>
        </label>

        <p v-if="errorMsg" class="rounded-lg bg-black/25 p-3 text-xs text-[#f2c12e]">
          {{ errorMsg }}
        </p>
      </form>
    </div>

    <!-- Footer CTA -->
    <div
      v-if="!submitted"
      class="border-t px-6 py-5"
      style="border-color: var(--border)"
    >
      <button
        type="submit"
        form="quote-drawer-form"
        :disabled="sending"
        class="w-full rounded-full py-4 text-base font-medium transition active:scale-97 disabled:opacity-60"
        style="background: var(--accent); color: var(--accent-text)"
      >
        {{ sending ? 'Uploading Photo & Sending Quote...' : 'Get Your Price Instantly' }}
      </button>
    </div>
  </aside>
</template>